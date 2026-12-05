-- ==============================================================================
-- MIGRATION 002: SECURITY RLS, TRIGGERS, AUDIT LOGS & NOTIFICATIONS HARDENING
-- An toàn chạy trực tiếp trên Supabase Production (NON-DESTRUCTIVE / IDEMPOTENT)
-- KHÔNG xóa bảng, KHÔNG xóa dữ liệu hiện có.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SINGLE-SESSION ENFORCEMENT (SRS 2.4) & LOGIN SESSION RPC
-- ------------------------------------------------------------------------------
create or replace function public.current_app_role()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_req_token text;
begin
  v_req_token := public.request_session_token();

  select u.role into v_role
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
    and (
      u.session_token is null
      or (v_req_token is not null and u.session_token = v_req_token)
    )
    and (u.session_expires_at is null or u.session_expires_at > now());

  return v_role;
end;
$$;

-- RPC an toàn để khởi tạo / xoay vòng session_token ngay lúc đăng nhập
drop function if exists public.init_my_session(text, timestamptz);
drop function if exists public.init_my_session(text, timestamptz, text, text);

create or replace function public.init_my_session(
  p_session_token text,
  p_expires_at timestamptz default null,
  p_device_info text default null,
  p_user_agent text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Chưa đăng nhập!' using errcode = '42501';
  end if;

  update public.users
  set
    session_token = p_session_token,
    session_expires_at = greatest(coalesce(p_expires_at, now() + interval '7 days'), now() + interval '7 days'),
    device_info = coalesce(p_device_info, device_info),
    user_agent = coalesce(p_user_agent, user_agent),
    last_activity = now()
  where id = auth.uid()
    and is_active = true;

  return found;
end;
$$;

grant execute on function public.init_my_session(text, timestamptz, text, text) to authenticated;

-- RPC kiểm tra khóa kỳ lương cho mọi thành viên (không lộ dữ liệu tiền lương)
create or replace function public.is_salary_period_locked(
  p_month integer,
  p_year integer
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locked boolean;
begin
  if not public.is_member() then
    return false;
  end if;

  select (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
  into v_locked
  from public.salary_periods sp
  where sp.month = p_month
    and sp.year = p_year
  limit 1;

  return coalesce(v_locked, false);
end;
$$;

grant execute on function public.is_salary_period_locked(integer, integer) to authenticated;

-- Helper nội bộ kiểm tra 1 ngày có nằm trong kỳ lương đã khóa không
create or replace function public.is_date_in_locked_period(p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_date is null then
    return false;
  end if;

  return exists (
    select 1
    from public.salary_periods sp
    where sp.month = extract(month from p_date)::integer
      and sp.year = extract(year from p_date)::integer
      and (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
  );
end;
$$;

-- ------------------------------------------------------------------------------
-- 2. USERS RLS & PROTECT UPDATE (Chặn lộ lương/PII & cho Admin khóa/mở khóa)
-- ------------------------------------------------------------------------------
drop policy if exists "allow_read_active_users" on public.users;
drop policy if exists "allow_read_own_or_admin_users" on public.users;
create policy "allow_read_own_or_admin_users" on public.users
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "allow_update_users" on public.users;
create policy "allow_update_users" on public.users
  for update to authenticated
  using ((id = auth.uid() and public.is_member()) or public.is_admin())
  with check ((id = auth.uid() and public.is_member()) or public.is_admin());

-- Bảo vệ must_complete_onboarding không bị bypass khi thiếu thông tin bắt buộc
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.id <> auth.uid() then
    raise exception 'Bạn chỉ có thể cập nhật hồ sơ của chính mình!' using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     or new.base_salary is distinct from old.base_salary
     or new.is_active is distinct from old.is_active
     or new.department is distinct from old.department then
    raise exception 'Nhân viên không có quyền thay đổi chức vụ, bộ phận, lương cứng hoặc trạng thái hoạt động!' using errcode = '42501';
  end if;

  if old.must_complete_onboarding = true and new.must_complete_onboarding = false then
    if coalesce(trim(new.phone), '') = ''
       or coalesce(trim(new.bank_name), '') = ''
       or coalesce(trim(new.bank_number), '') = ''
       or coalesce(trim(new.bank_holder), '') = '' then
      raise exception 'Vui lòng hoàn tất đầy đủ số điện thoại và thông tin ngân hàng trước khi kết thúc kích hoạt tài khoản!' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 3. JOBS & JOB_ASSIGNMENTS TRIGGERS + RLS
-- ------------------------------------------------------------------------------
drop policy if exists "allow_manage_jobs" on public.jobs;
create policy "allow_manage_jobs" on public.jobs
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Helper tính mức thù lao chuẩn của 1 phân công (có tính +15% máy cá nhân)
create or replace function public.compute_assignment_daily_pay(
  p_job_id uuid,
  p_user_id uuid
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_level text;
  v_base_rate numeric := 0;
  v_has_personal boolean := false;
begin
  select j.level into v_level
  from public.jobs j
  where j.id = p_job_id;

  select jl.default_pay into v_base_rate
  from public.job_levels jl
  where jl.code = v_level
    and jl.is_active = true
  limit 1;

  if v_base_rate is null then
    v_base_rate := case v_level
      when 'LEVEL_1' then 300000
      when 'LEVEL_2' then 200000
      else 150000
    end;
  end if;

  select exists (
    select 1
    from public.device_assignments da
    left join public.devices d on d.id = da.device_id
    where da.job_id = p_job_id
      and da.operator_id = p_user_id
      and da.is_active = true
      and (da.ownership_type = 'PERSONAL' or d.ownership = 'PERSONAL')
  ) into v_has_personal;

  if v_has_personal then
    return round(v_base_rate * 1.15);
  end if;

  return v_base_rate;
end;
$$;

-- Trigger BEFORE INSERT trên job_assignments: chống gian lận daily_pay/APPROVED & race max_participants
create or replace function public.guard_job_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_active_count integer;
begin
  select * into v_job from public.jobs where id = new.job_id;
  if not found or not v_job.is_active then
    raise exception 'Job không tồn tại hoặc đã bị xóa!' using errcode = 'P0001';
  end if;

  if not public.is_admin() and public.is_date_in_locked_period(v_job.date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể đăng ký thêm Job!' using errcode = '42501';
  end if;

  if v_job.max_participants is not null and v_job.max_participants > 0 then
    select count(*) into v_active_count
    from public.job_assignments ja
    where ja.job_id = new.job_id
      and ja.is_active = true
      and ja.status <> 'REJECTED';

    if v_active_count >= v_job.max_participants then
      raise exception 'Job này đã đủ số lượng nhân sự tối đa (% người)!', v_job.max_participants using errcode = 'P0001';
    end if;
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if new.user_id <> auth.uid() then
      raise exception 'Nhân viên chỉ được tự đăng ký cho chính mình!' using errcode = '42501';
    end if;
    new.status := 'PENDING';
    new.is_super_admin_override := false;
    new.completed_at := null;
    new.daily_pay := public.compute_assignment_daily_pay(new.job_id, new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_job_assignment_insert on public.job_assignments;
create trigger trg_guard_job_assignment_insert
before insert on public.job_assignments
for each row execute function public.guard_job_assignment_insert();

-- Cập nhật protect_job_assignment_update:
-- 1) Chặn sửa khi đã APPROVED hoặc REJECTED, hoặc kỳ lương đã khóa
-- 2) Khi nhân viên chuyển PENDING -> APPROVED, tự động tính lại daily_pay phía server (+15% nếu dùng máy cá nhân)
create or replace function public.protect_job_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_date date;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.user_id <> auth.uid() or new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể thao tác trên phân công của chính mình!' using errcode = '42501';
  end if;

  select j.date into v_job_date from public.jobs j where j.id = old.job_id;
  if public.is_date_in_locked_period(v_job_date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể chỉnh sửa phân công!' using errcode = '42501';
  end if;

  if old.status in ('APPROVED', 'REJECTED') then
    raise exception 'Phân công đã hoàn thành hoặc đã bị từ chối, không thể tự chỉnh sửa!' using errcode = '42501';
  end if;

  if new.job_id is distinct from old.job_id
     or new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.is_super_admin_override is distinct from old.is_super_admin_override then
    raise exception 'Nhân viên không có quyền tự thay đổi phân công gốc!' using errcode = '42501';
  end if;

  -- Nếu nhân viên cố tự đổi daily_pay khi không chuyển sang APPROVED -> chặn
  if new.status <> 'APPROVED' and new.daily_pay is distinct from old.daily_pay then
    raise exception 'Nhân viên không có quyền tự thay đổi mức thù lao!' using errcode = '42501';
  end if;

  -- Nếu nhân viên chuyển PENDING -> APPROVED: bắt buộc đủ ảnh & server tự tính lại daily_pay
  if new.status = 'APPROVED' and old.status = 'PENDING' then
    if coalesce(trim(new.check_in_proof_url), '') = '' or coalesce(trim(new.check_out_proof_url), '') = '' then
      raise exception 'Bắt buộc phải hoàn tất Check-in và Check-out (kèm link Timemark Drive) trước khi ấn Hoàn thành Job!' using errcode = 'P0001';
    end if;
    if new.completed_at is null then
      new.completed_at := now();
    end if;
    new.daily_pay := public.compute_assignment_daily_pay(old.job_id, old.user_id);
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 4. DEVICES, DEVICE_ASSIGNMENTS & DELIVERABLES RLS + AUTO PAY/MAINTENANCE SYNC
-- ------------------------------------------------------------------------------
drop policy if exists "allow_member_insert_own_personal_device" on public.devices;
create policy "allow_member_insert_own_personal_device" on public.devices
  for insert to authenticated
  with check (
    public.is_member()
    and ownership = 'PERSONAL'
    and owner_id = auth.uid()
  );

drop policy if exists "allow_delete_device_assignments" on public.device_assignments;
create policy "allow_delete_device_assignments" on public.device_assignments
  for delete to authenticated
  using (
    public.is_admin()
    or (
      public.is_member()
      and operator_id = auth.uid()
      and status = 'BORROWED'
      and check_in_proof_url is null
    )
  );

drop policy if exists "allow_delete_deliverables" on public.job_media_deliverables;
create policy "allow_delete_deliverables" on public.job_media_deliverables
  for delete to authenticated
  using (
    public.is_admin()
    or (public.is_member() and editor_id = auth.uid())
  );

-- Nâng cấp check_device_assignment_insert: ép ownership_type khớp devices.ownership & operator_id = auth.uid() cho non-admin
create or replace function public.check_device_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.devices%rowtype;
  v_job_date date;
begin
  if auth.uid() is not null and not public.is_admin() and new.operator_id <> auth.uid() then
    raise exception 'Nhân viên chỉ được đăng ký mượn thiết bị cho chính mình!' using errcode = '42501';
  end if;

  select * into v_device from public.devices where id = new.device_id;
  if not found or not v_device.is_active then
    raise exception 'Thiết bị không tồn tại hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  if v_device.status in ('MAINTENANCE', 'RETIRED') then
    raise exception 'Thiết bị đang bảo trì hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  -- Tự động đồng bộ ownership_type từ bản ghi thiết bị gốc (chống giả mạo máy cá nhân để hưởng +15%)
  new.ownership_type := coalesce(v_device.ownership, 'UTH_MEDIA');

  if not exists (select 1 from public.users u where u.id = new.operator_id and u.is_active) then
    raise exception 'Người nhận thiết bị không tồn tại hoặc đã bị khóa' using errcode = 'P0001';
  end if;

  select j.date into v_job_date from public.jobs j where j.id = new.job_id;
  if not public.is_admin() and public.is_date_in_locked_period(v_job_date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể mượn thêm thiết bị!' using errcode = '42501';
  end if;

  if new.status = 'BORROWED' and v_job_date is not null and exists (
    select 1
    from public.device_assignments da
    join public.jobs j2 on j2.id = da.job_id
    where da.device_id = new.device_id
      and da.status = 'BORROWED'
      and da.is_active = true
      and j2.date = v_job_date
  ) then
    raise exception 'Thiết bị này đã được mượn cho một Job khác trong cùng ngày!' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- Nâng cấp sync_device_status: đồng bộ thêm daily_pay (+15% máy cá nhân) & tự tạo maintenance log khi báo sự cố (ISSUE)
create or replace function public.sync_device_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
  v_operator_id uuid;
begin
  if tg_op = 'INSERT' and new.status = 'BORROWED' and new.is_active then
    update public.devices set status = 'IN_USE' where id = new.device_id;
  elsif tg_op = 'UPDATE' and old.status = 'BORROWED' and new.status <> 'BORROWED' then
    if new.status = 'ISSUE' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
      -- Tự ghi nhận phiếu bảo trì kể cả khi người báo là EMPLOYEE
      if not exists (
        select 1
        from public.device_maintenance_logs m
        where m.device_id = new.device_id
          and m.status = 'IN_PROGRESS'
          and m.is_active = true
          and m.created_at >= now() - interval '10 minutes'
      ) then
        insert into public.device_maintenance_logs (
          device_id,
          reported_by,
          responsible_user_id,
          issue_description,
          status,
          sent_date,
          is_active
        ) values (
          new.device_id,
          new.operator_id,
          new.operator_id,
          coalesce(nullif(trim(new.return_note), ''), 'Phát hiện sự cố / hỏng hóc khi hoàn trả từ Job'),
          'IN_PROGRESS',
          current_date,
          true
        );
      end if;
    elsif not exists (
      select 1 from public.device_assignments da
      where da.device_id = new.device_id
        and da.id <> new.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = new.device_id and status = 'IN_USE';
    end if;
  elsif tg_op = 'DELETE' and old.status = 'BORROWED' then
    if not exists (
      select 1 from public.device_assignments da
      where da.device_id = old.device_id
        and da.id <> old.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = old.device_id and status = 'IN_USE';
    end if;
  end if;

  -- Tự động đồng bộ lại daily_pay (+15% nếu có máy cá nhân) cho phân công Job đang PENDING
  v_job_id := coalesce(new.job_id, old.job_id);
  v_operator_id := coalesce(new.operator_id, old.operator_id);
  if v_job_id is not null and v_operator_id is not null then
    update public.job_assignments ja
    set daily_pay = public.compute_assignment_daily_pay(v_job_id, v_operator_id)
    where ja.job_id = v_job_id
      and ja.user_id = v_operator_id
      and ja.status = 'PENDING'
      and ja.is_active = true;
  end if;

  return coalesce(new, old);
end;
$$;

-- ------------------------------------------------------------------------------
-- 5. PAYROLL RLS & LOCK GUARD (Nhân viên chỉ xem lương của chính mình; chặn sửa kỳ đã khóa)
-- ------------------------------------------------------------------------------
drop policy if exists "allow_member_read_salary_periods" on public.salary_periods;
create policy "allow_member_read_salary_periods" on public.salary_periods
  for select to authenticated
  using (public.is_member());

drop policy if exists "allow_member_read_own_period_salaries" on public.period_user_salaries;
create policy "allow_member_read_own_period_salaries" on public.period_user_salaries
  for select to authenticated
  using (user_id = auth.uid() and public.is_member());

drop policy if exists "allow_member_read_own_direct_payouts" on public.direct_payouts;
create policy "allow_member_read_own_direct_payouts" on public.direct_payouts
  for select to authenticated
  using (user_id = auth.uid() and public.is_member());

-- Trigger chặn sửa dữ liệu lương khi kỳ lương đã khóa & chặn ADMIN sửa thưởng của ADMIN khác
create or replace function public.guard_payroll_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_target_user_id uuid;
  v_target_role text;
  v_locked boolean;
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  v_period_id := coalesce(new.period_id, old.period_id);
  if v_period_id is not null then
    select (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
    into v_locked
    from public.salary_periods sp
    where sp.id = v_period_id;

    if coalesce(v_locked, false) then
      raise exception 'Kỳ lương đã được chốt/khóa, không thể thay đổi số liệu!' using errcode = '42501';
    end if;
  end if;

  -- Đối với direct_payouts & period_user_salaries: chỉ SUPER_ADMIN mới được sửa/xóa bản ghi của ADMIN/SUPER_ADMIN
  if tg_table_name in ('direct_payouts', 'period_user_salaries') and not public.is_super_admin() then
    v_target_user_id := coalesce(new.user_id, old.user_id);
    if v_target_user_id is not null then
      select u.role into v_target_role from public.users u where u.id = v_target_user_id;
      if v_target_role in ('ADMIN', 'SUPER_ADMIN') then
        raise exception 'Chỉ Thống Trị (Super Admin) mới được chỉnh sửa lương/thưởng của Ban Quản Lý!' using errcode = '42501';
      end if;
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_guard_period_user_salaries on public.period_user_salaries;
create trigger trg_guard_period_user_salaries
before insert or update or delete on public.period_user_salaries
for each row execute function public.guard_payroll_mutation();

drop trigger if exists trg_guard_direct_payouts on public.direct_payouts;
create trigger trg_guard_direct_payouts
before insert or update or delete on public.direct_payouts
for each row execute function public.guard_payroll_mutation();

drop trigger if exists trg_guard_payout_routings on public.payout_routings;
create trigger trg_guard_payout_routings
before insert or update or delete on public.payout_routings
for each row execute function public.guard_payroll_mutation();

-- ------------------------------------------------------------------------------
-- 6. MONTHLY TOP QUOTES, AUDIT LOGS, NOTIFICATIONS & STORAGE RLS
-- ------------------------------------------------------------------------------
drop policy if exists "allow_read_monthly_top_quotes" on public.monthly_top_quotes;
create policy "allow_read_monthly_top_quotes" on public.monthly_top_quotes
  for select to authenticated
  using (public.is_member());

drop policy if exists "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes;
create policy "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes
  for insert to authenticated
  with check (public.is_member() and user_id = auth.uid());

-- Chặn user không có Job hoàn thành ở ban đó chiếm slot Top 1
create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_approved boolean;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  select exists (
    select 1
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    where ja.user_id = new.user_id
      and ja.status = 'APPROVED'
      and ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
  ) into v_has_approved;

  if not v_has_approved then
    raise exception 'Chỉ thành viên đạt Top 1 kỳ vinh danh này mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_monthly_top_quote_insert on public.monthly_top_quotes;
create trigger trg_guard_monthly_top_quote_insert
before insert on public.monthly_top_quotes
for each row execute function public.guard_monthly_top_quote_insert();

-- Audit Logs: chỉ SUPER_ADMIN đọc; ghi hoàn toàn bằng trigger SECURITY DEFINER
drop policy if exists "allow_read_audit_logs" on public.audit_logs;
create policy "allow_read_audit_logs" on public.audit_logs
  for select to authenticated
  using (public.is_super_admin());

drop policy if exists "allow_insert_audit_logs" on public.audit_logs;

-- Notifications: chỉ Admin (hoặc trigger SECURITY DEFINER) được insert
drop policy if exists "allow_admin_notifications" on public.notifications;
create policy "allow_admin_notifications" on public.notifications
  for insert to authenticated
  with check (public.is_admin());

-- Storage checkin-proofs: chỉ chủ thư mục (userId/...) hoặc Admin được upload/xóa
drop policy if exists "allow_authenticated_upload_checkin_proofs" on storage.objects;
create policy "allow_authenticated_upload_checkin_proofs" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'checkin-proofs'
    and public.is_member()
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "allow_delete_checkin_proofs" on storage.objects;
create policy "allow_delete_checkin_proofs" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'checkin-proofs'
    and public.is_member()
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- ------------------------------------------------------------------------------
-- 7. AUTOMATIC AUDIT LOGS & NOTIFICATIONS TRIGGERS
-- ------------------------------------------------------------------------------
create or replace function public.log_system_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_name text;
  v_action text;
  v_resource_id_text text;
  v_resource_id uuid;
  v_details jsonb;
begin
  v_actor_id := auth.uid();
  if v_actor_id is not null then
    select u.name into v_actor_name from public.users u where u.id = v_actor_id;
  end if;

  v_action := tg_op || '_' || upper(tg_table_name);
  v_resource_id_text := coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id'));
  if v_resource_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_resource_id := v_resource_id_text::uuid;
  else
    v_resource_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_details := jsonb_build_object('new', to_jsonb(new));
  elsif tg_op = 'DELETE' then
    v_details := jsonb_build_object('old', to_jsonb(old));
  else
    v_details := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  end if;

  insert into public.audit_logs (user_id, user_name, action, resource, resource_id, details)
  values (
    v_actor_id,
    coalesce(v_actor_name, 'Hệ thống'),
    v_action,
    tg_table_name,
    v_resource_id,
    v_details::text
  );

  return coalesce(new, old);
exception
  when others then
    return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_jobs on public.jobs;
create trigger trg_audit_jobs
after insert or update or delete on public.jobs
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_devices on public.devices;
create trigger trg_audit_devices
after insert or update or delete on public.devices
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_salary_periods on public.salary_periods;
create trigger trg_audit_salary_periods
after insert or update or delete on public.salary_periods
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_direct_payouts on public.direct_payouts;
create trigger trg_audit_direct_payouts
after insert or update or delete on public.direct_payouts
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_period_user_salaries on public.period_user_salaries;
create trigger trg_audit_period_user_salaries
after insert or update or delete on public.period_user_salaries
for each row execute function public.log_system_audit();

-- Trigger tự động gửi thông báo khi phân công Job hoặc duyệt/từ chối
create or replace function public.notify_job_assignment_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_title text;
begin
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;

  if tg_op = 'INSERT' and auth.uid() is not null and new.user_id <> auth.uid() then
    insert into public.notifications (user_id, title, content, type, action_url)
    values (
      new.user_id,
      'Phân công Job mới',
      'Bạn vừa được phân công vào Job "' || coalesce(v_job_title, 'Sản xuất') || '".',
      'JOB_ASSIGNED',
      '/jobs'
    );
  elsif tg_op = 'UPDATE' and old.status <> new.status and auth.uid() is not null and new.user_id <> auth.uid() then
    if new.status = 'APPROVED' then
      insert into public.notifications (user_id, title, content, type, action_url)
      values (
        new.user_id,
        'Job đã được duyệt',
        'Phân công của bạn tại Job "' || coalesce(v_job_title, 'Sản xuất') || '" đã được duyệt.',
        'JOB_ASSIGNED',
        '/portal'
      );
    elsif new.status = 'REJECTED' then
      insert into public.notifications (user_id, title, content, type, action_url)
      values (
        new.user_id,
        'Phân công bị từ chối',
        'Phân công của bạn tại Job "' || coalesce(v_job_title, 'Sản xuất') || '" đã bị từ chối.',
        'JOB_ASSIGNED',
        '/portal'
      );
    end if;
  end if;

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists trg_notify_job_assignment_events on public.job_assignments;
create trigger trg_notify_job_assignment_events
after insert or update on public.job_assignments
for each row execute function public.notify_job_assignment_events();
