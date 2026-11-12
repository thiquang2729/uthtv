-- =============================================================================
-- UTH MEDIA - 002_security.sql
-- Row Level Security, phân quyền 3 cấp, trigger bảo vệ dữ liệu, audit log.
-- Có thể chạy lại nhiều lần (idempotent).
--
-- Vai trò:
--   SUPER_ADMIN (Thống trị) : toàn quyền, duy nhất được đổi vai trò / tạo Admin
--   ADMIN       (Quản trị)  : quản lý job, thiết bị, lương, nhân viên
--   EMPLOYEE    (Nhân viên) : chỉ xem/sửa dữ liệu của chính mình
--   anon        (chưa đăng nhập): KHÔNG có quyền gì
-- =============================================================================

-- -----------------------------------------------------------------------------
-- PHẦN 0: QUYỀN MẶC ĐỊNH – chặn hoàn toàn anon
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Xóa toàn bộ policy cũ để tạo lại
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- PHẦN 1: HÀM PHÂN QUYỀN
-- -----------------------------------------------------------------------------

-- Token phiên do client gửi kèm trong header "x-uth-session"
create or replace function public.request_session_token()
returns text
language sql
stable
set search_path = public
as $$
  select nullif(
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-uth-session',
    ''
  );
$$;

-- Vai trò của người đang gọi API. Trả về NULL nếu:
--   - chưa đăng nhập / tài khoản bị khóa
--   - phiên đã bị thay thế bởi thiết bị khác hoặc đã hết hạn
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.role
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
    and (
      u.session_token is null
      or public.request_session_token() is null
      or u.session_token = public.request_session_token()
    )
    and (u.session_expires_at is null or u.session_expires_at > now());
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() is not null;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() in ('ADMIN', 'SUPER_ADMIN'), false);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'SUPER_ADMIN', false);
$$;

-- Danh bạ nội bộ: chỉ thông tin an toàn (không có lương, ngân hàng, phiên đăng nhập)
create or replace function public.get_user_directory()
returns table (id uuid, name text, department text, role text, avatar_url text, phone text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.name, u.department, u.role, u.avatar_url, u.phone
  from public.users u
  where public.is_member() and u.is_active = true
  order by u.name;
$$;

revoke execute on function public.request_session_token() from public, anon;
revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
revoke execute on function public.get_user_directory() from public, anon;
grant execute on function public.request_session_token() to authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.get_user_directory() to authenticated;

-- -----------------------------------------------------------------------------
-- PHẦN 2: TRIGGER BẢO VỆ DỮ LIỆU
-- Quy ước: auth.uid() IS NULL nghĩa là backend (service_role / SQL editor)
-- -----------------------------------------------------------------------------

-- 2.1 Chặn tự nâng quyền / tự sửa lương
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Không được thay đổi email hoặc mã tài khoản' using errcode = '42501';
  end if;

  if not public.is_admin() then
    if new.role is distinct from old.role
       or new.base_salary is distinct from old.base_salary
       or new.is_active is distinct from old.is_active
       or new.department is distinct from old.department
       or new.specialization_id is distinct from old.specialization_id then
      raise exception 'Bạn không có quyền thay đổi vai trò, lương, bộ phận hoặc trạng thái tài khoản'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if not public.is_super_admin() then
    if old.role = 'SUPER_ADMIN' and old.id <> v_uid then
      raise exception 'Chỉ Thống Trị mới được chỉnh sửa tài khoản Thống Trị' using errcode = '42501';
    end if;
    if new.role is distinct from old.role then
      raise exception 'Chỉ Thống Trị mới được thay đổi vai trò' using errcode = '42501';
    end if;
    if old.role = 'ADMIN' and new.base_salary is distinct from old.base_salary then
      raise exception 'Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin!' using errcode = '42501';
    end if;
  end if;

  if old.id = v_uid and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    raise exception 'Không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_user_update on public.users;
create trigger trg_protect_user_update before update on public.users
  for each row execute function public.protect_user_update();

-- 2.2 Tự liên kết khóa ngoại danh mục từ mã (department / bank_name / category) và đồng bộ active <-> is_active
create or replace function public.sync_user_catalog_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_active is null and new.active is not null then
      new.is_active := new.active;
    elsif new.active is null and new.is_active is not null then
      new.active := new.is_active;
    elsif new.active is distinct from new.is_active then
      new.is_active := coalesce(new.is_active, new.active, true);
      new.active := new.is_active;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.is_active is distinct from old.is_active then
      new.active := new.is_active;
    elsif new.active is distinct from old.active then
      new.is_active := new.active;
    end if;
  end if;

  if tg_op = 'INSERT' or new.department is distinct from old.department then
    new.specialization_id := (select s.id from public.specializations s where s.code = new.department limit 1);
  end if;

  if tg_op = 'INSERT' or new.bank_name is distinct from old.bank_name then
    new.bank_id := (
      select b.id from public.banks b
      where new.bank_name is not null
        and (b.code = new.bank_name
             or b.short_name = new.bank_name
             or b.name = new.bank_name
             or b.short_name = split_part(new.bank_name, ' - ', 1)
             or (b.short_name || ' - ' || b.name) = new.bank_name)
      limit 1
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_user_catalog_links on public.users;
create trigger trg_sync_user_catalog_links before insert or update on public.users
  for each row execute function public.sync_user_catalog_links();

create or replace function public.sync_device_category()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.category is distinct from old.category then
    new.category_id := (select c.id from public.device_categories c where c.code = new.category limit 1);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_device_category on public.devices;
create trigger trg_sync_device_category before insert or update on public.devices
  for each row execute function public.sync_device_category();

-- 2.3 Kiểm tra trước khi bàn giao thiết bị
create or replace function public.check_device_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.devices%rowtype;
begin
  select * into v_device from public.devices where id = new.device_id;
  if not found or not v_device.is_active then
    raise exception 'Thiết bị không tồn tại hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;
  if new.status = 'BORROWED' and v_device.status <> 'AVAILABLE' then
    raise exception 'Thiết bị đang không sẵn sàng (đang dùng / bảo trì / ngừng sử dụng)' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.users u where u.id = new.operator_id and u.is_active) then
    raise exception 'Người nhận thiết bị không tồn tại hoặc đã bị khóa' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_check_device_assignment_insert on public.device_assignments;
create trigger trg_check_device_assignment_insert before insert on public.device_assignments
  for each row execute function public.check_device_assignment_insert();

-- 2.4 Nhân viên chỉ được trả thiết bị / báo sự cố trên phiếu của chính mình
create or replace function public.protect_device_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'BORROWED' and old.status = 'BORROWED' and new.return_date is null then
    new.return_date := now();
  end if;

  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.job_id is distinct from old.job_id
     or new.device_id is distinct from old.device_id
     or new.operator_id is distinct from old.operator_id
     or new.borrow_date is distinct from old.borrow_date
     or new.shift_time is distinct from old.shift_time
     or new.handover_note is distinct from old.handover_note
     or new.is_active is distinct from old.is_active then
    raise exception 'Bạn chỉ được xác nhận hoàn trả thiết bị' using errcode = '42501';
  end if;

  if old.status <> 'BORROWED' then
    raise exception 'Phiếu bàn giao này đã được đóng' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_device_assignment_update on public.device_assignments;
create trigger trg_protect_device_assignment_update before update on public.device_assignments
  for each row execute function public.protect_device_assignment_update();

-- 2.5 Đồng bộ trạng thái thiết bị theo phiếu bàn giao (nguyên tử, không phụ thuộc client)
create or replace function public.sync_device_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'BORROWED' and new.is_active then
    update public.devices set status = 'IN_USE' where id = new.device_id;
  elsif tg_op = 'UPDATE' and old.status = 'BORROWED' and new.status <> 'BORROWED' then
    update public.devices
      set status = case when new.status = 'ISSUE' then 'MAINTENANCE' else 'AVAILABLE' end
      where id = new.device_id and status = 'IN_USE';
  elsif tg_op = 'DELETE' and old.status = 'BORROWED' then
    update public.devices set status = 'AVAILABLE' where id = old.device_id and status = 'IN_USE';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_device_status on public.device_assignments;
create trigger trg_sync_device_status after insert or update or delete on public.device_assignments
  for each row execute function public.sync_device_status();

-- 2.6 Duyệt & Khóa kỳ lương:
--     - Khi đã duyệt (status = 'APPROVED'), tự động khóa sổ (is_locked = true).
--     - Khi kỳ lương đã duyệt / khóa, CHỈ THỐNG TRỊ (SUPER_ADMIN) mới được mở lại và chuyển về DRAFT (Chưa duyệt).
create or replace function public.protect_salary_period_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Khi Admin bấm Duyệt bảng lương -> tự động khóa sổ luôn
  if new.status = 'APPROVED' and old.status <> 'APPROVED' then
    new.is_locked := true;
  end if;

  -- Nếu kỳ lương đã được duyệt hoặc đã khóa -> chỉ SUPER_ADMIN mới được sửa / mở khóa lại
  if (old.status = 'APPROVED' or old.is_locked = true) then
    if auth.uid() is not null and not public.is_super_admin() then
      raise exception 'Bảng lương đã được duyệt và khóa sổ. Chỉ Thống Trị (Super Admin) mới có quyền mở lại!'
        using errcode = '42501';
    end if;

    -- Khi Thống Trị mở khóa lại -> chuyển trạng thái về DRAFT (Chưa duyệt)
    if new.is_locked = false or new.status = 'DRAFT' then
      new.is_locked := false;
      new.status := 'DRAFT';
      new.approved_by := null;
      new.approved_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_salary_period_update on public.salary_periods;
create trigger trg_protect_salary_period_update before update on public.salary_periods
  for each row execute function public.protect_salary_period_update();

create or replace function public.check_period_unlocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid := coalesce(new.period_id, old.period_id);
begin
  if exists (
    select 1 from public.salary_periods p
    where p.id = v_period_id and (p.is_locked or p.status = 'APPROVED')
  ) then
    raise exception 'Bảng lương đã được duyệt và khóa sổ, không thể chỉnh sửa! Chỉ Thống Trị mới có thể mở lại.'
      using errcode = 'P0001';
  end if;

  if tg_table_name in ('period_user_salaries', 'direct_payouts') then
    if tg_op in ('INSERT', 'UPDATE') and exists (
      select 1 from public.users u where u.id = new.user_id and u.role = 'SUPER_ADMIN'
    ) then
      raise exception 'Tài khoản Thống Trị không thuộc danh sách tính lương' using errcode = 'P0001';
    end if;

    -- Admin chỉ được sửa lương/thưởng của Nhân viên (EMPLOYEE), chỉ Thống Trị mới được sửa của Admin
    if exists (
      select 1 from public.users u
      where u.id = coalesce(new.user_id, old.user_id)
        and u.role = 'ADMIN'
    ) and auth.uid() is not null and not public.is_super_admin() then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa lương hoặc thưởng của Admin!'
        using errcode = '42501';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_check_period_unlocked on public.period_user_salaries;
create trigger trg_check_period_unlocked before insert or update or delete on public.period_user_salaries
  for each row execute function public.check_period_unlocked();
drop trigger if exists trg_check_period_unlocked on public.direct_payouts;
create trigger trg_check_period_unlocked before insert or update or delete on public.direct_payouts
  for each row execute function public.check_period_unlocked();
drop trigger if exists trg_check_period_unlocked on public.payout_routings;
create trigger trg_check_period_unlocked before insert or update or delete on public.payout_routings
  for each row execute function public.check_period_unlocked();

create or replace function public.check_job_period_unlocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date;
begin
  select j.date into v_date from public.jobs j where j.id = coalesce(new.job_id, old.job_id);
  if v_date is not null and exists (
    select 1 from public.salary_periods p
    where p.month = extract(month from v_date)::int
      and p.year = extract(year from v_date)::int
      and (p.is_locked or p.status = 'APPROVED')
  ) then
    raise exception 'Bảng lương của tháng này đã được duyệt và khóa sổ, không thể thay đổi chấm công!'
      using errcode = 'P0001';
  end if;

  -- Admin chỉ được gán/sửa thù lao Job của Nhân viên (EMPLOYEE), chỉ Thống Trị mới được sửa của Admin
  if exists (
    select 1 from public.users u
    where u.id = coalesce(new.user_id, old.user_id)
      and u.role = 'ADMIN'
  ) and auth.uid() is not null and not public.is_super_admin() then
    raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền gán hoặc chỉnh sửa thù lao Job của Admin!'
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_check_job_period_unlocked on public.job_assignments;
create trigger trg_check_job_period_unlocked before insert or update or delete on public.job_assignments
  for each row execute function public.check_job_period_unlocked();

-- 2.7 Thông báo chỉ được đánh dấu đã đọc
create or replace function public.protect_notification_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
     or new.title is distinct from old.title
     or new.content is distinct from old.content
     or new.type is distinct from old.type
     or new.action_url is distinct from old.action_url then
    raise exception 'Chỉ được đánh dấu thông báo đã đọc' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_notification_update on public.notifications;
create trigger trg_protect_notification_update before update on public.notifications
  for each row execute function public.protect_notification_update();

-- 2.8 Tự tạo thông báo khi được phân công job / bàn giao thiết bị
create or replace function public.notify_on_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_date date;
  v_device text;
begin
  if tg_table_name = 'job_assignments' then
    select j.title, j.date into v_title, v_date from public.jobs j where j.id = new.job_id;
    insert into public.notifications (user_id, title, content, type)
    values (new.user_id, 'Bạn có lịch làm việc mới',
            format('Bạn được phân công "%s" ngày %s.', coalesce(v_title, 'Job'), to_char(v_date, 'DD/MM/YYYY')),
            'JOB_ASSIGNED');
  elsif tg_table_name = 'device_assignments' then
    select d.code || ' - ' || d.name into v_device from public.devices d where d.id = new.device_id;
    insert into public.notifications (user_id, title, content, type)
    values (new.operator_id, 'Bạn vừa nhận bàn giao thiết bị',
            format('Thiết bị %s đã được bàn giao cho bạn. Vui lòng bảo quản và hoàn trả đúng hạn.', coalesce(v_device, '')),
            'DEVICE_ALERT');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_job_assignment on public.job_assignments;
create trigger trg_notify_job_assignment after insert on public.job_assignments
  for each row execute function public.notify_on_assignment();
drop trigger if exists trg_notify_device_assignment on public.device_assignments;
create trigger trg_notify_device_assignment after insert on public.device_assignments
  for each row execute function public.notify_on_assignment();

-- -----------------------------------------------------------------------------
-- PHẦN 3: AUDIT LOG TỰ ĐỘNG (client không thể ghi / sửa / xóa, chỉ ghi thao tác của Admin/User thực tế)
-- -----------------------------------------------------------------------------
create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_action text;
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  v_ignored text[] := array['updated_at', 'session_token', 'device_info', 'ip_address',
                            'user_agent', 'last_activity', 'session_expires_at',
                            'avatar_url', 'bank_qr_code'];
  v_details jsonb;
begin
  -- Không ghi log khi chạy script hệ thống / seed SQL (auth.uid() IS NULL)
  if v_uid is null then
    return coalesce(new, old);
  end if;

  -- Không ghi log khi hệ thống tự khởi tạo kỳ lương nháp (DRAFT) lúc mở trang
  if tg_table_name = 'salary_periods' and tg_op = 'INSERT' and (v_new ->> 'status') = 'DRAFT' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('old', v_old -> n.key, 'new', n.value))
      into v_details
      from jsonb_each(v_new) n
     where not (n.key = any (v_ignored))
       and (v_old -> n.key) is distinct from n.value;
    if v_details is null then
      return new; -- chỉ thay đổi thông tin phiên / ảnh → không ghi log
    end if;

    -- Bỏ qua log tự động đồng bộ trạng thái thiết bị khi mượn/trả
    if tg_table_name = 'devices' and v_details ? 'status' and (select count(*) from jsonb_object_keys(v_details)) = 1 then
      return new;
    end if;

    -- Đính kèm khóa ngoại ngữ cảnh để biết chỉnh sửa nhân sự / thiết bị / job nào
    if v_new ? 'user_id' then v_details := v_details || jsonb_build_object('user_id', v_new -> 'user_id'); end if;
    if v_new ? 'period_id' then v_details := v_details || jsonb_build_object('period_id', v_new -> 'period_id'); end if;
    if v_new ? 'device_id' then v_details := v_details || jsonb_build_object('device_id', v_new -> 'device_id'); end if;
    if v_new ? 'operator_id' then v_details := v_details || jsonb_build_object('operator_id', v_new -> 'operator_id'); end if;
    if v_new ? 'job_id' then v_details := v_details || jsonb_build_object('job_id', v_new -> 'job_id'); end if;
  elsif tg_op = 'INSERT' then
    v_details := v_new - v_ignored;
  else
    v_details := v_old - v_ignored;
  end if;

  v_action := case
    when tg_table_name = 'salary_periods' and tg_op = 'UPDATE'
         and (v_new ->> 'status') = 'APPROVED' and (v_old ->> 'status') <> 'APPROVED' then 'APPROVE_PAYROLL'
    when tg_table_name = 'job_assignments' and tg_op = 'INSERT' then 'RECORD_DAILY_JOB'
    when tg_table_name = 'device_assignments' and tg_op = 'INSERT' then 'ASSIGN_DEVICE'
    when tg_table_name = 'device_assignments' and tg_op = 'UPDATE'
         and (v_old ->> 'status') = 'BORROWED' and (v_new ->> 'status') <> 'BORROWED' then 'RETURN_DEVICE'
    else tg_op || '_' || upper(tg_table_name)
  end;

  select u.name into v_name from public.users u where u.id = v_uid;

  insert into public.audit_logs (action, resource, resource_id, user_id, user_name, details)
  values (
    v_action,
    tg_table_name,
    coalesce((v_new ->> 'id'), (v_old ->> 'id'))::uuid,
    v_uid,
    coalesce(v_name, 'Quản trị viên'),
    left(v_details::text, 4000)
  );

  return coalesce(new, old);
end;
$$;

-- Xóa trigger audit trên các bảng danh mục tĩnh (banks, specializations, device_categories)
drop trigger if exists trg_audit on public.banks;
drop trigger if exists trg_audit on public.specializations;
drop trigger if exists trg_audit on public.device_categories;

do $$
declare
  t text;
begin
  foreach t in array array[
    'users', 'salary_periods', 'period_user_salaries', 'payout_routings', 'direct_payouts',
    'jobs', 'job_assignments', 'devices', 'device_assignments', 'device_maintenance_logs',
    'campaigns', 'job_media_deliverables'
  ] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format(
      'create trigger trg_audit after insert or update or delete on public.%I
         for each row execute function public.write_audit_log()', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- PHẦN 4: ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.banks enable row level security;
alter table public.specializations enable row level security;
alter table public.device_categories enable row level security;
alter table public.campaigns enable row level security;
alter table public.users enable row level security;
alter table public.salary_periods enable row level security;
alter table public.period_user_salaries enable row level security;
alter table public.payout_routings enable row level security;
alter table public.jobs enable row level security;
alter table public.job_assignments enable row level security;
alter table public.job_media_deliverables enable row level security;
alter table public.direct_payouts enable row level security;
alter table public.devices enable row level security;
alter table public.device_assignments enable row level security;
alter table public.device_maintenance_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- 4.1 Danh mục, chiến dịch, job, thiết bị, kỳ lương: thành viên xem – admin quản lý
do $$
declare
  t text;
begin
  foreach t in array array[
    'banks', 'specializations', 'device_categories', 'campaigns',
    'jobs', 'devices', 'salary_periods'
  ] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_member())',
                   t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_admin())',
                   t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
                   t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())',
                   t || '_delete', t);
  end loop;
end $$;

-- 4.2 Users: xem/sửa của mình, admin xem/sửa tất cả. Tạo/xóa chỉ qua Edge Function (service_role).
--     (Đọc hồ sơ của mình không cần is_member để app phát hiện được tài khoản bị khóa / phiên bị thay thế.)
create policy users_select on public.users for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy users_update on public.users for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- 4.3 Lương cá nhân & khoản chi trực tiếp: chỉ xem của mình, admin quản lý
do $$
declare
  t text;
begin
  foreach t in array array['period_user_salaries', 'direct_payouts'] loop
    execute format(
      'create policy %I on public.%I for select to authenticated
         using ((user_id = auth.uid() and public.is_member()) or public.is_admin())',
      t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_admin())',
                   t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
                   t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())',
                   t || '_delete', t);
  end loop;
end $$;

-- 4.3b Phân công Job: thành viên xem được ekip cùng ca quay, admin quản lý
create policy job_assignments_select on public.job_assignments for select to authenticated
  using (public.is_member());
create policy job_assignments_insert on public.job_assignments for insert to authenticated
  with check (public.is_admin());
create policy job_assignments_update on public.job_assignments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy job_assignments_delete on public.job_assignments for delete to authenticated
  using (public.is_admin());

-- 4.4 Luồng chi trả: chỉ admin
create policy payout_routings_all on public.payout_routings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 4.5 Bàn giao thiết bị: thành viên xem (biết ai đang giữ máy), admin quản lý,
--     người nhận được cập nhật để hoàn trả (trigger 2.4 giới hạn cột)
create policy device_assignments_select on public.device_assignments for select to authenticated
  using (public.is_member());
create policy device_assignments_insert on public.device_assignments for insert to authenticated
  with check (public.is_admin());
create policy device_assignments_update on public.device_assignments for update to authenticated
  using (public.is_admin() or (operator_id = auth.uid() and public.is_member()))
  with check (public.is_admin() or (operator_id = auth.uid() and public.is_member()));
create policy device_assignments_delete on public.device_assignments for delete to authenticated
  using (public.is_admin());

-- 4.6 Nhật ký bảo trì: thành viên báo hỏng, admin quản lý
create policy device_maintenance_logs_select on public.device_maintenance_logs for select to authenticated
  using (public.is_admin()
         or ((reported_by = auth.uid() or responsible_user_id = auth.uid()) and public.is_member()));
create policy device_maintenance_logs_insert on public.device_maintenance_logs for insert to authenticated
  with check (public.is_admin() or (reported_by = auth.uid() and public.is_member()));
create policy device_maintenance_logs_update on public.device_maintenance_logs for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy device_maintenance_logs_delete on public.device_maintenance_logs for delete to authenticated
  using (public.is_admin());

-- 4.7 Sản phẩm media: thành viên xem, admin quản lý, editor được cập nhật tiến độ
create policy job_media_deliverables_select on public.job_media_deliverables for select to authenticated
  using (public.is_member());
create policy job_media_deliverables_insert on public.job_media_deliverables for insert to authenticated
  with check (public.is_admin());
create policy job_media_deliverables_update on public.job_media_deliverables for update to authenticated
  using (public.is_admin() or (editor_id = auth.uid() and public.is_member()))
  with check (public.is_admin() or (editor_id = auth.uid() and public.is_member()));
create policy job_media_deliverables_delete on public.job_media_deliverables for delete to authenticated
  using (public.is_admin());

-- 4.8 Thông báo: chỉ của mình; admin gửi
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid() and public.is_member());
create policy notifications_insert on public.notifications for insert to authenticated
  with check (public.is_admin());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid() and public.is_member())
  with check (user_id = auth.uid() and public.is_member());
create policy notifications_delete on public.notifications for delete to authenticated
  using ((user_id = auth.uid() and public.is_member()) or public.is_admin());

-- 4.9 Audit log: CHỈ THỐNG TRỊ (SUPER_ADMIN) mới có quyền xem, không ai ghi/sửa/xóa qua API
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.is_super_admin());
revoke insert, update, delete on public.audit_logs from authenticated;
