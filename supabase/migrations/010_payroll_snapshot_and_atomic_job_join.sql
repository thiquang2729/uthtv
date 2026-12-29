-- 010: Giữ nguyên dữ liệu tính lương khi khóa kỳ và đăng ký Job kèm máy trong một giao dịch.
begin;

-- Bảng riêng vì mọi thành viên đều có thể đọc metadata của salary_periods.
create table if not exists public.payroll_snapshots (
  period_id uuid primary key references public.salary_periods(id) on delete cascade,
  captured_at timestamptz not null default now(),
  payload jsonb not null
);
alter table public.payroll_snapshots enable row level security;
revoke all on public.payroll_snapshots from public, anon, authenticated;

-- Một câu lệnh đọc nhất quán. Chỉ lưu các trường ma trận sử dụng, không sao chép phiên đăng nhập.
create or replace function public.build_payroll_snapshot(p_id uuid, p_start date)
returns jsonb language sql stable security definer set search_path = pg_catalog, public
as $$
  with jobs_in_period as (
    select id, date, title, shift_time, location, drive_folder_url
    from public.jobs
    where is_active and date >= p_start and date < p_start + interval '1 month'
  ), members as (
    select u.id, u.name, u.role, u.department, u.is_active, u.bank_number, u.bank_name,
           u.bank_holder, coalesce(s.fixed_salary, u.base_salary, 0) as base_salary,
           s.id as salary_id, s.payout_source, s.delegate_note
    from public.users u
    left join public.period_user_salaries s on s.user_id = u.id and s.period_id = p_id and s.is_active
    where u.role <> 'SUPER_ADMIN'
  ), shifts as (
    select a.id, a.job_id, a.user_id, a.role, a.role_title, a.daily_pay, a.status,
           a.check_in_at, a.check_in_location, a.check_in_proof_url,
           a.check_out_at, a.check_out_location, a.check_out_proof_url,
           a.completed_at, a.is_super_admin_override
    from public.job_assignments a join jobs_in_period j on j.id = a.job_id
    where a.is_active and a.status <> 'REJECTED'
  ), equipment as (
    select da.id, da.job_id, da.operator_id, da.device_id, da.status,
           case when d.ownership = 'PERSONAL' then 'PERSONAL' else da.ownership_type end as ownership_type,
           da.check_in_at, da.check_in_proof_url, da.check_out_proof_url
    from public.device_assignments da join jobs_in_period j on j.id = da.job_id
    join public.devices d on d.id = da.device_id
    where da.is_active
  ), payouts as (
    select id, user_id, amount, reason, date from public.direct_payouts
    where period_id = p_id and is_active
  )
  select jsonb_build_object(
    'users', array(select m from members m where m.is_active or m.salary_id is not null
       or m.id in (select user_id from shifts where status = 'APPROVED')
       or m.id in (select user_id from payouts)
       order by m.is_active desc, m.role, m.name, m.id),
    'jobs', array(select j from jobs_in_period j order by j.date desc, j.id),
    'assignments', array(select a from shifts a),
    'devices', array(select d from equipment d),
    'directPayouts', array(select p from payouts p order by p.date desc, p.id),
    'payoutRoutings', array(select r from public.payout_routings r
       where r.period_id = p_id and r.is_active order by r.created_at, r.id)
  );
$$;
revoke all on function public.build_payroll_snapshot(uuid, date) from public, anon, authenticated;

create or replace function public.sync_payroll_snapshot()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  if coalesce(new.is_locked, false) or new.status in ('APPROVED', 'PAID') then
    -- APPROVED -> PAID và thao tác chốt lặp lại không tính lại tiền.
    if tg_op = 'INSERT' or not (coalesce(old.is_locked, false) or old.status in ('APPROVED', 'PAID')) then
      insert into public.payroll_snapshots(period_id, payload)
      values (new.id, public.build_payroll_snapshot(new.id, make_date(new.year, new.month, 1)));
    end if;
  elsif tg_op = 'UPDATE' and (coalesce(old.is_locked, false) or old.status in ('APPROVED', 'PAID')) then
    delete from public.payroll_snapshots where period_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_payroll_snapshot() from public, anon, authenticated;
drop trigger if exists trg_sync_payroll_snapshot on public.salary_periods;
create trigger trg_sync_payroll_snapshot after insert or update of status, is_locked on public.salary_periods
for each row execute function public.sync_payroll_snapshot();

-- Kỳ cũ chỉ có thể cố định theo dữ liệu còn lưu tại ngày nâng cấp. Chạy lại không ghi đè.
insert into public.payroll_snapshots(period_id, payload)
select sp.id, public.build_payroll_snapshot(sp.id, make_date(sp.year, sp.month, 1))
from public.salary_periods sp
where (sp.is_locked or sp.status in ('APPROVED', 'PAID'))
  and not exists (select 1 from public.payroll_snapshots s where s.period_id = sp.id)
on conflict do nothing;

create or replace function public.get_payroll_snapshot(p_period_id uuid, p_user_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public
as $$
declare
  v_data jsonb;
  v_user text := p_user_id::text;
  v_shifts jsonb;
begin
  if auth.uid() is null or not public.is_member() then
    raise exception 'Không có quyền xem bảng lương.' using errcode = '42501';
  end if;
  if not public.is_admin() then
    v_user := auth.uid()::text;
  end if;
  select s.payload into strict v_data
  from public.payroll_snapshots s join public.salary_periods sp on sp.id = s.period_id
  where s.period_id = p_period_id and sp.is_active and (sp.is_locked or sp.status in ('APPROVED','PAID'));
  if v_user is null then return v_data; end if;

  select coalesce(jsonb_agg(a), '[]') into v_shifts
  from jsonb_array_elements(v_data->'assignments') a where a->>'user_id' = v_user;
  return jsonb_build_object(
    'users', array(select u from jsonb_array_elements(v_data->'users') u where u->>'id' = v_user),
    'jobs', array(select j from jsonb_array_elements(v_data->'jobs') j
      where j->>'id' in (select a->>'job_id' from jsonb_array_elements(v_shifts) a)),
    'assignments', v_shifts,
    'devices', array(select d from jsonb_array_elements(v_data->'devices') d where d->>'operator_id' = v_user),
    'directPayouts', array(select p from jsonb_array_elements(v_data->'directPayouts') p where p->>'user_id' = v_user),
    'payoutRoutings', '[]'::jsonb
  );
end;
$$;
revoke all on function public.get_payroll_snapshot(uuid, uuid) from public, anon;
grant execute on function public.get_payroll_snapshot(uuid, uuid) to authenticated;

-- Không cho client chốt nhầm trên DB chưa cài trigger. RLS vẫn kiểm tra quyền cập nhật.
create or replace function public.approve_salary_period(p_period_id uuid, p_approved_by text)
returns public.salary_periods language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare v_period public.salary_periods;
begin
  update public.salary_periods set is_locked = true, status = 'APPROVED',
    approved_by = p_approved_by, approved_at = now()
  where id = p_period_id and is_active and not coalesce(is_locked, false) and status in ('DRAFT', 'IN_REVIEW')
  returning * into v_period;
  if not found then
    raise exception 'Không thể chốt kỳ lương. Vui lòng tải lại bảng lương và kiểm tra quyền thao tác.';
  end if;
  return v_period;
end;
$$;
revoke all on function public.approve_salary_period(uuid, text) from public, anon;
grant execute on function public.approve_salary_period(uuid, text) to authenticated;

-- Đồng bộ với cả thao tác mượn máy riêng. Trigger này chạy trước trg_check_device_assignment_insert.
create or replace function public.guard_borrow_slot()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_date date;
begin
  if new.status = 'BORROWED' and new.is_active then
    perform pg_advisory_xact_lock(10, hashtext(new.device_id::text));
    perform pg_advisory_xact_lock(11, hashtext(new.operator_id::text));
    select date into v_date from public.jobs where id = new.job_id;
    if exists (
      select 1 from public.device_assignments da join public.jobs j on j.id = da.job_id
      where da.operator_id = new.operator_id and da.is_active and da.status = 'BORROWED' and j.date = v_date
    ) then
      raise exception 'Người nhận đã có thiết bị trong ngày này. Mỗi người chỉ được mượn một máy.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_borrow_slot() from public, anon, authenticated;
drop trigger if exists trg_borrow_slot on public.device_assignments;
create trigger trg_borrow_slot before insert on public.device_assignments
for each row execute function public.guard_borrow_slot();

create or replace function public.join_job_with_device(
  p_job_id uuid, p_user_id uuid, p_role text, p_role_title text, p_device_id uuid, p_daily_pay numeric
)
returns uuid language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare
  v_job public.jobs;
  v_assignment_id uuid;
begin
  if not public.is_member() or (p_user_id <> auth.uid() and not public.is_admin()) then
    raise exception 'Không có quyền phân công nhân sự này.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(12, hashtext(p_job_id::text));
  select * into strict v_job from public.jobs where id = p_job_id and is_active;
  if exists (select 1 from public.job_assignments where job_id = p_job_id and user_id = p_user_id) then
    raise exception 'Nhân sự đã có phân công trong Job này.';
  end if;

  -- Ghi máy trước để trigger tính thù lao thấy đúng máy cá nhân ngay khi tạo phân công.
  -- Lỗi ở bất kỳ bước nào đều hủy cả hai bản ghi, trạng thái máy và thông báo.
  insert into public.device_assignments(job_id, device_id, operator_id, borrow_date, shift_time)
  values (p_job_id, p_device_id, p_user_id, v_job.date::timestamp at time zone 'Asia/Ho_Chi_Minh', v_job.shift_time);
  insert into public.job_assignments(job_id, user_id, role, role_title, daily_pay, status)
  values (p_job_id, p_user_id, p_role, p_role_title, p_daily_pay, 'PENDING')
  returning id into v_assignment_id;
  return v_assignment_id;
end;
$$;
revoke all on function public.join_job_with_device(uuid, uuid, text, text, uuid, numeric) from public, anon;
grant execute on function public.join_job_with_device(uuid, uuid, text, text, uuid, numeric) to authenticated;

notify pgrst, 'reload schema';
commit;
