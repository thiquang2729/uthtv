-- ==============================================================================
-- MIGRATION 005: SECURITY AUDIT & BUSINESS LOGIC HARDENING
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Khắc phục:
--   - CRIT-01: Khôi phục đầy đủ phân cấp bảo vệ trong protect_user_update()
--   - CRIT-02: Chặn URL minh chứng nguy hiểm (javascript:, data:image/svg+xml) ở tầng DB
--   - HIGH-01: Chặn lộ cột daily_pay trên job_assignments cho nhân sự khác + RPC lấy thù lao hợp lệ
--   - HIGH-03: Chuẩn hóa JSON diff trong log_system_audit() & gắn đủ trigger audit
--   - HIGH-04: Siết policy UPDATE trên job_media_deliverables cho Admin hoặc thành viên thuộc Job đó
--   - HIGH-05: Xác minh đúng Ban (spec_code) và đúng Top 1 trong guard_monthly_top_quote_insert()
--   - MED-02 : Trigger đồng bộ devices.status từ device_maintenance_logs & RPC đóng phiếu mượn quá hạn
-- Lưu ý: Giữ nguyên quyền nhân viên tạo Job / dùng máy cá nhân / tự hoàn thành theo yêu cầu dự án.
-- ==============================================================================

begin;

-- ------------------------------------------------------------------------------
-- 1. CRIT-01: KHÔI PHỤC BẢO VỆ PHÂN CẤP TRONG protect_user_update()
-- ------------------------------------------------------------------------------
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- Cho phép seed / service role / migration backend
  if v_uid is null then
    return new;
  end if;

  -- Chặn đổi khóa định danh và email với mọi phiên đăng nhập
  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Không được thay đổi email hoặc mã tài khoản!' using errcode = '42501';
  end if;

  -- 1) Trường hợp nhân viên thường (EMPLOYEE)
  if not public.is_admin() then
    if old.id <> v_uid then
      raise exception 'Bạn chỉ có thể cập nhật hồ sơ của chính mình!' using errcode = '42501';
    end if;

    if new.role is distinct from old.role
       or new.base_salary is distinct from old.base_salary
       or new.is_active is distinct from old.is_active
       or new.active is distinct from old.active
       or new.department is distinct from old.department
       or new.specialization_id is distinct from old.specialization_id then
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
  end if;

  -- 2) Trường hợp ADMIN (không phải SUPER_ADMIN)
  if not public.is_super_admin() then
    if old.role in ('SUPER_ADMIN', 'ADMIN') and old.id <> v_uid then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa hoặc khóa tài khoản Quản Trị!' using errcode = '42501';
    end if;

    if new.role is distinct from old.role then
      raise exception 'Chỉ Thống Trị (Super Admin) mới được thay đổi vai trò tài khoản!' using errcode = '42501';
    end if;

    if old.role = 'ADMIN' and new.base_salary is distinct from old.base_salary then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa lương của Admin!' using errcode = '42501';
    end if;
  end if;

  -- 3) Không ai được tự đổi vai trò hoặc tự khóa chính mình
  if old.id = v_uid and (
    new.role is distinct from old.role
    or new.is_active is distinct from old.is_active
    or new.active is distinct from old.active
  ) then
    raise exception 'Không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình!' using errcode = '42501';
  end if;

  -- 4) Khi khóa tài khoản -> đồng bộ active và thu hồi session ngay lập tức
  if new.is_active = false or (new.active = false and old.active = true) then
    new.is_active := false;
    new.active := false;
    new.session_token := null;
    new.session_expires_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_user_update on public.users;
create trigger trg_protect_user_update
before update on public.users
for each row execute function public.protect_user_update();

-- ------------------------------------------------------------------------------
-- 2. CRIT-02: CHẶN PROOF URL NGUY HIỂM (javascript:, data:image/svg+xml) Ở TẦNG DB
-- ------------------------------------------------------------------------------
create or replace function public.is_safe_proof_url(p_url text)
returns boolean
language plpgsql
immutable
as $$
declare
  v_clean text := trim(coalesce(p_url, ''));
begin
  if v_clean = '' then
    return true;
  end if;

  -- Cho phép http(s) URL
  if v_clean ~* '^https?://' then
    return true;
  end if;

  -- Chỉ cho phép ảnh raster base64 (chặn tuyệt đối data:image/svg+xml và mọi data: khác)
  if v_clean ~* '^data:image/(jpeg|jpg|png|webp|gif|bmp);base64,' then
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.guard_safe_proof_urls()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.check_in_proof_url is not null and not public.is_safe_proof_url(new.check_in_proof_url) then
    raise exception 'Đường dẫn minh chứng Check-in không hợp lệ hoặc không an toàn!' using errcode = '22023';
  end if;

  if new.check_out_proof_url is not null and not public.is_safe_proof_url(new.check_out_proof_url) then
    raise exception 'Đường dẫn minh chứng Check-out không hợp lệ hoặc không an toàn!' using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_job_assignment_proof_urls on public.job_assignments;
create trigger trg_guard_job_assignment_proof_urls
before insert or update of check_in_proof_url, check_out_proof_url on public.job_assignments
for each row execute function public.guard_safe_proof_urls();

drop trigger if exists trg_guard_device_assignment_proof_urls on public.device_assignments;
create trigger trg_guard_device_assignment_proof_urls
before insert or update of check_in_proof_url, check_out_proof_url on public.device_assignments
for each row execute function public.guard_safe_proof_urls();

-- ------------------------------------------------------------------------------
-- 3. HIGH-01: CHẶN LỘ CỘT daily_pay TRÊN job_assignments + RPC AN TOÀN
-- ------------------------------------------------------------------------------
revoke select on public.job_assignments from public, anon, authenticated;
grant select (
  id,
  job_id,
  user_id,
  role,
  role_title,
  status,
  check_in_at,
  check_in_location,
  check_in_proof_url,
  check_out_at,
  check_out_location,
  check_out_proof_url,
  completed_at,
  is_super_admin_override,
  is_active,
  created_at,
  updated_at
) on public.job_assignments to authenticated;

create or replace function public.get_visible_assignment_pays(p_assignment_ids uuid[])
returns table (
  id uuid,
  daily_pay numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_member() then
    return;
  end if;

  if p_assignment_ids is null or array_length(p_assignment_ids, 1) is null then
    return;
  end if;

  return query
  select ja.id, ja.daily_pay
  from public.job_assignments ja
  where ja.id = any(p_assignment_ids)
    and (public.is_admin() or ja.user_id = auth.uid());
end;
$$;

revoke execute on function public.get_visible_assignment_pays(uuid[]) from public, anon;
grant execute on function public.get_visible_assignment_pays(uuid[]) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. HIGH-04: SIẾT POLICY UPDATE TRÊN job_media_deliverables
-- Chỉ Admin hoặc thành viên đang được thêm vào chính Job đó mới được sửa sản phẩm
-- ------------------------------------------------------------------------------
drop policy if exists "allow_update_deliverables" on public.job_media_deliverables;
create policy "allow_update_deliverables" on public.job_media_deliverables
  for update to authenticated
  using (
    public.is_admin()
    or (
      public.is_member()
      and exists (
        select 1
        from public.job_assignments ja
        where ja.job_id = job_media_deliverables.job_id
          and ja.user_id = auth.uid()
          and ja.is_active = true
          and ja.status <> 'REJECTED'
      )
    )
  )
  with check (
    public.is_admin()
    or (
      public.is_member()
      and exists (
        select 1
        from public.job_assignments ja
        where ja.job_id = job_media_deliverables.job_id
          and ja.user_id = auth.uid()
          and ja.is_active = true
          and ja.status <> 'REJECTED'
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 5. HIGH-05: XÁC MINH ĐÚNG BAN & ĐÚNG TOP 1 TRONG guard_monthly_top_quote_insert()
-- ------------------------------------------------------------------------------
create or replace function public.resolve_honor_spec_code(
  p_role text,
  p_role_title text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_val text;
  i integer;
  v_candidates text[] := array[coalesce(p_role, ''), coalesce(p_role_title, '')];
begin
  for i in 1..2 loop
    v_val := upper(trim(v_candidates[i]));
    if v_val = '' then
      continue;
    end if;

    if v_val in ('CONTENT', 'MC')
       or v_val like '%MC%'
       or v_val like '%BIÊN TẬP%'
       or v_val like '%BIEN TAP%'
       or v_val like '%NỘI DUNG%'
       or v_val like '%NOI DUNG%'
       or v_val like '%KỊCH BẢN%'
       or v_val like '%KICH BAN%'
       or v_val like '%DẪN%'
       or v_val like '%DAN%'
       or v_val like '%HOST%' then
      return 'CONTENT';
    end if;

    if v_val in ('TECHNICAL', 'DESIGN')
       or v_val like '%QUAY%'
       or v_val like '%DỰNG%'
       or v_val like '%QUAY DUNG%'
       or v_val like '%DUNG CLIP%'
       or v_val like '%DUNG VIDEO%'
       or v_val like '%DUNG PHIM%'
       or v_val like '%KỸ THUẬT%'
       or v_val like '%KY THUAT%'
       or v_val like '%CAMERA%'
       or v_val like '%THIẾT KẾ%'
       or v_val like '%THIET KE%'
       or v_val like '%ĐỒ HỌA%'
       or v_val like '%DO HOA%'
       or v_val like '%POSTER%'
       or v_val like '%BANNER%' then
      return 'TECHNICAL';
    end if;

    if v_val = 'LOGISTICS'
       or v_val like '%HẬU CẦN%'
       or v_val like '%HAU CAN%'
       or v_val like '%SẢN XUẤT%'
       or v_val like '%SAN XUAT%'
       or v_val like '%ĐẠO CỤ%'
       or v_val like '%DAO CU%' then
      return 'LOGISTICS';
    end if;
  end loop;

  return 'OTHER';
end;
$$;

create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner_id uuid;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể lưu câu nói dấu ấn cho chính tài khoản của mình!' using errcode = '42501';
  end if;

  with spec_stats as (
    select
      ja.user_id,
      count(*) filter (where ja.status = 'APPROVED') as completed_jobs,
      count(*) filter (where ja.status <> 'REJECTED') as total_jobs
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    where ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
      and public.resolve_honor_spec_code(ja.role, ja.role_title) = new.spec_code
    group by ja.user_id
  )
  select ss.user_id
  into v_winner_id
  from spec_stats ss
  left join public.users u on u.id = ss.user_id
  where ss.completed_jobs > 0
  order by
    ss.completed_jobs desc,
    (ss.completed_jobs::numeric / nullif(ss.total_jobs, 0)) desc,
    coalesce(u.name, '') asc
  limit 1;

  if v_winner_id is null or v_winner_id <> new.user_id then
    raise exception 'Chỉ thành viên đạt Top 1 của Ban này trong kỳ vinh danh mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_monthly_top_quote_insert on public.monthly_top_quotes;
create trigger trg_guard_monthly_top_quote_insert
before insert on public.monthly_top_quotes
for each row execute function public.guard_monthly_top_quote_insert();

-- ------------------------------------------------------------------------------
-- 6. HIGH-03: CHUẨN HÓA ĐỊNH DẠNG JSON DIFF TRONG log_system_audit() & GẮN ĐỦ TRIGGER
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
  v_new_json jsonb;
  v_old_json jsonb;
  v_details jsonb := '{}'::jsonb;
  v_key text;
  v_old_val jsonb;
  v_new_val jsonb;
  v_changed_count integer := 0;
  v_context_keys text[] := array[
    'user_id', 'period_id', 'job_id', 'device_id', 'operator_id',
    'title', 'name', 'code', 'month', 'year', 'category', 'ownership', 'owner_name'
  ];
  v_ignored_keys text[] := array[
    'updated_at', 'last_activity', 'session_token', 'session_expires_at',
    'device_info', 'user_agent', 'ip_address'
  ];
begin
  v_actor_id := auth.uid();
  if v_actor_id is not null then
    select u.name into v_actor_name from public.users u where u.id = v_actor_id;
  end if;

  v_action := tg_op || '_' || upper(tg_table_name);
  v_new_json := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  v_old_json := case when tg_op in ('DELETE', 'UPDATE') then to_jsonb(old) else null end;

  -- Loại bỏ trường session nhạy cảm khỏi snapshot
  if v_new_json is not null then
    v_new_json := v_new_json - 'session_token' - 'session_expires_at' - 'device_info' - 'user_agent' - 'ip_address';
  end if;
  if v_old_json is not null then
    v_old_json := v_old_json - 'session_token' - 'session_expires_at' - 'device_info' - 'user_agent' - 'ip_address';
  end if;

  v_resource_id_text := coalesce(v_new_json->>'id', v_old_json->>'id');
  if v_resource_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_resource_id := v_resource_id_text::uuid;
  else
    v_resource_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_details := v_new_json;
  elsif tg_op = 'DELETE' then
    v_details := v_old_json;
  else
    -- UPDATE: chỉ ghi diff từng trường nghiệp vụ thay đổi theo định dạng { col: { old, new } }
    for v_key in
      select key from jsonb_object_keys(v_new_json || v_old_json) as key
    loop
      if v_key = any(v_ignored_keys) then
        continue;
      end if;
      v_old_val := v_old_json -> v_key;
      v_new_val := v_new_json -> v_key;
      if v_old_val is distinct from v_new_val then
        v_details := v_details || jsonb_build_object(
          v_key,
          jsonb_build_object('old', v_old_val, 'new', v_new_val)
        );
        v_changed_count := v_changed_count + 1;
      end if;
    end loop;

    -- Bỏ qua nếu chỉ thay đổi timestamp/session heartbeat
    if v_changed_count = 0 then
      return new;
    end if;

    -- Bổ sung trường ngữ cảnh (nếu chưa nằm trong diff) để UI hiển thị tên nhân sự/Job/thiết bị/kỳ lương
    foreach v_key in array v_context_keys loop
      if not (v_details ? v_key) and (v_new_json ? v_key) and (v_new_json ->> v_key) is not null then
        v_details := v_details || jsonb_build_object(v_key, v_new_json -> v_key);
      end if;
    end loop;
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

-- Gắn đầy đủ trigger audit cho các bảng nghiệp vụ trọng yếu
drop trigger if exists trg_audit_users on public.users;
create trigger trg_audit_users
after insert or update or delete on public.users
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_jobs on public.jobs;
create trigger trg_audit_jobs
after insert or update or delete on public.jobs
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_job_assignments on public.job_assignments;
create trigger trg_audit_job_assignments
after insert or update or delete on public.job_assignments
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_job_media_deliverables on public.job_media_deliverables;
create trigger trg_audit_job_media_deliverables
after insert or update or delete on public.job_media_deliverables
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_campaigns on public.campaigns;
create trigger trg_audit_campaigns
after insert or update or delete on public.campaigns
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_devices on public.devices;
create trigger trg_audit_devices
after insert or update or delete on public.devices
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_device_assignments on public.device_assignments;
create trigger trg_audit_device_assignments
after insert or update or delete on public.device_assignments
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_device_maintenance_logs on public.device_maintenance_logs;
create trigger trg_audit_device_maintenance_logs
after insert or update or delete on public.device_maintenance_logs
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

drop trigger if exists trg_audit_payout_routings on public.payout_routings;
create trigger trg_audit_payout_routings
after insert or update or delete on public.payout_routings
for each row execute function public.log_system_audit();

-- ------------------------------------------------------------------------------
-- 7. MED-02: ĐỒNG BỘ ATOMIC TRẠNG THÁI THIẾT BỊ TỪ BẢO TRÌ & RPC ĐÓNG PHIẾU QUÁ HẠN
-- ------------------------------------------------------------------------------
create or replace function public.sync_device_status_from_maintenance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_other_in_progress boolean;
  v_has_active_borrow boolean;
begin
  if tg_op = 'INSERT' then
    if new.is_active = true and new.status = 'IN_PROGRESS' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
    elsif new.is_active = true and new.status = 'CANT_FIX' then
      update public.devices set status = 'RETIRED' where id = new.device_id;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and (new.status is distinct from old.status or new.is_active is distinct from old.is_active) then
    if new.is_active = true and new.status = 'IN_PROGRESS' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
    elsif new.is_active = true and new.status = 'CANT_FIX' then
      update public.devices set status = 'RETIRED' where id = new.device_id;
    elsif new.status = 'FIXED' or new.is_active = false then
      select exists (
        select 1 from public.device_maintenance_logs m
        where m.device_id = new.device_id
          and m.id <> new.id
          and m.is_active = true
          and m.status = 'IN_PROGRESS'
      ) into v_has_other_in_progress;

      if not v_has_other_in_progress then
        select exists (
          select 1 from public.device_assignments da
          where da.device_id = new.device_id
            and da.is_active = true
            and da.status = 'BORROWED'
        ) into v_has_active_borrow;

        update public.devices
        set status = case when v_has_active_borrow then 'IN_USE' else 'AVAILABLE' end
        where id = new.device_id
          and status in ('MAINTENANCE', 'RETIRED');
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_device_status_from_maintenance on public.device_maintenance_logs;
create trigger trg_sync_device_status_from_maintenance
after insert or update on public.device_maintenance_logs
for each row execute function public.sync_device_status_from_maintenance();

-- RPC an toàn đóng phiếu mượn thiết bị đã quá ngày (tránh bị RLS chặn khi nhân sự khác mượn ở Job mới)
create or replace function public.close_expired_device_assignment(p_assignment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_job_end_date date;
  v_status text;
begin
  if not public.is_member() then
    raise exception 'Chưa đăng nhập hoặc tài khoản không hợp lệ!' using errcode = '42501';
  end if;

  select
    da.status,
    coalesce(j.end_date, j.date, (da.borrow_date at time zone 'Asia/Ho_Chi_Minh')::date)
  into v_status, v_job_end_date
  from public.device_assignments da
  left join public.jobs j on j.id = da.job_id
  where da.id = p_assignment_id
    and da.is_active = true;

  if not found or v_status <> 'BORROWED' then
    return false;
  end if;

  if v_job_end_date is null or v_job_end_date >= v_today_vn then
    return false;
  end if;

  update public.device_assignments
  set
    status = 'RETURNED',
    return_date = now(),
    return_note = coalesce(nullif(trim(return_note), ''), 'Hệ thống tự động đóng phiếu mượn do Job đã qua ngày')
  where id = p_assignment_id
    and status = 'BORROWED';

  return found;
end;
$$;

revoke execute on function public.close_expired_device_assignment(uuid) from public, anon;
grant execute on function public.close_expired_device_assignment(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';
