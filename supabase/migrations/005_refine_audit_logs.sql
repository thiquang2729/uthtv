-- =============================================================================
-- UTH MEDIA - 005_refine_audit_logs.sql
-- Tinh chỉnh Nhật Ký Audit:
--   1. Chỉ duy nhất vai trò Thống Trị (SUPER_ADMIN) mới có quyền truy cập audit_logs.
--   2. Xóa bỏ các bản ghi rác do chạy SQL Seed (INSERT_BANKS, Hệ thống, INIT_SYSTEM,
--      tự động tạo kỳ lương nháp...).
--   3. Cập nhật trigger write_audit_log() chỉ ghi lại thao tác thực tế của Admin
--      (chỉnh lương, thưởng, thêm/xóa/gán thiết bị, tạo Job, chấm công, nhân sự).
-- =============================================================================

-- 1. Dọn sạch các bản ghi hệ thống / danh mục tĩnh đang làm nhiễu bảng Audit Log
delete from public.audit_logs
where resource in ('banks', 'specializations', 'device_categories', 'notifications')
   or action in ('INIT_SYSTEM', 'CREATE_PERIOD')
   or user_id is null
   or user_name = 'Hệ thống';

-- 2. Gỡ trigger audit khỏi các bảng danh mục tĩnh
drop trigger if exists trg_audit on public.banks;
drop trigger if exists trg_audit on public.specializations;
drop trigger if exists trg_audit on public.device_categories;

-- 3. Cập nhật hàm ghi Audit Log: chỉ ghi thao tác thực tế kèm ngữ cảnh nhân sự/thiết bị/job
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
      return new;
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

-- 4. Phân quyền RLS: Chỉ duy nhất SUPER_ADMIN (Thống Trị) được xem bảng audit_logs
drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.is_super_admin());

-- 5. Bảo vệ kỳ lương đã duyệt:
--    - Khi đã duyệt (APPROVED), tự động khóa sổ (is_locked = true).
--    - Chỉ duy nhất Thống Trị (SUPER_ADMIN) mới có quyền mở khóa lại và chuyển về DRAFT (Chưa duyệt).
create or replace function public.protect_salary_period_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'APPROVED' and old.status <> 'APPROVED' then
    new.is_locked := true;
  end if;

  if (old.status = 'APPROVED' or old.is_locked = true) then
    if auth.uid() is not null and not public.is_super_admin() then
      raise exception 'Bảng lương đã được duyệt và khóa sổ. Chỉ Thống Trị (Super Admin) mới có quyền mở lại!'
        using errcode = '42501';
    end if;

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
