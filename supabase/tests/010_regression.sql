-- Chạy trên DB kiểm thử sau 010. Các tài khoản và giao dịch mẫu được hoàn tác.
begin;
insert into auth.users(id, email) values
  ('10000000-0000-0000-0000-000000000001', 'admin010@example.test'),
  ('10000000-0000-0000-0000-000000000002', 'crew010@example.test');
insert into public.users(id, name, email, role, base_salary) values
  ('10000000-0000-0000-0000-000000000001', 'Admin', 'admin010@example.test', 'ADMIN', 8000000),
  ('10000000-0000-0000-0000-000000000002', 'Crew', 'crew010@example.test', 'EMPLOYEE', 1000);
insert into public.jobs(id, title, date, max_participants) values
  ('20000000-0000-0000-0000-000000000001', 'Job 010 A', '2099-07-10', 1),
  ('20000000-0000-0000-0000-000000000002', 'Job 010 B', '2099-07-10', 2);
insert into public.devices(id, code, name, category, ownership) values
  ('30000000-0000-0000-0000-000000000001', '010-A', 'Camera A', 'Camera', 'PERSONAL'),
  ('30000000-0000-0000-0000-000000000002', '010-B', 'Camera B', 'Camera', 'UTH_MEDIA');
insert into public.salary_periods(id, month, year, title) values
  ('40000000-0000-0000-0000-000000000001', 7, 2099, 'Test 010');
insert into public.period_user_salaries(period_id, user_id, fixed_salary)
values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 0);
insert into public.direct_payouts(period_id, user_id, amount, reason, date)
values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 50000, 'Test', '2099-07-11');

set local role authenticated;
do $$
declare
  admin_id constant uuid := '10000000-0000-0000-0000-000000000001';
  crew_id constant uuid := '10000000-0000-0000-0000-000000000002';
  job_a constant uuid := '20000000-0000-0000-0000-000000000001';
  job_b constant uuid := '20000000-0000-0000-0000-000000000002';
  dev_a constant uuid := '30000000-0000-0000-0000-000000000001';
  dev_b constant uuid := '30000000-0000-0000-0000-000000000002';
  period constant uuid := '40000000-0000-0000-0000-000000000001';
  assigned uuid;
  frozen jsonb;
  personal jsonb;
begin
  perform set_config('request.jwt.claim.sub', crew_id::text, true);
  assigned := public.join_job_with_device(job_a, crew_id, 'TECHNICAL', null, dev_a, 0);
  assert exists (select 1 from public.job_assignments where id = assigned and status = 'PENDING');
  assert exists (select 1 from public.device_assignments where device_id = dev_a and operator_id = crew_id);
  assert exists (select 1 from public.devices where id = dev_a and status = 'IN_USE');
  begin
    perform public.join_job_with_device(job_b, crew_id, 'TECHNICAL', null, dev_b, 0);
    raise exception 'unexpected success' using errcode = 'XX000';
  exception when sqlstate 'P0001' then assert sqlerrm like '%đã có thiết bị%';
  end;

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  begin
    perform public.join_job_with_device(job_b, admin_id, 'TECHNICAL', null, dev_a, 0);
    raise exception 'unexpected success' using errcode = 'XX000';
  exception when sqlstate 'P0001' then assert sqlerrm like '%đã được mượn%';
  end;
  assert not exists (select 1 from public.job_assignments where job_id = job_b);
  begin
    -- Máy còn trống nhưng Job hết chỗ. Cả trạng thái máy cũng phải quay lại như cũ.
    perform public.join_job_with_device(job_a, admin_id, 'TECHNICAL', null, dev_b, 0);
    raise exception 'unexpected success' using errcode = 'XX000';
  exception when sqlstate 'P0001' then assert sqlerrm like '%đã đủ%';
  end;
  assert not exists (select 1 from public.device_assignments where device_id = dev_b);
  assert exists (select 1 from public.devices where id = dev_b and status = 'AVAILABLE');

  update public.job_assignments set status = 'APPROVED', daily_pay = 345000 where id = assigned;
  perform public.approve_salary_period(period, 'Admin');
  frozen := public.get_payroll_snapshot(period);
  assert jsonb_array_length(frozen->'users') = 2;
  assert (frozen->'users'->0->>'base_salary')::numeric = 8000000;
  assert (frozen->'assignments'->0->>'daily_pay')::numeric = 345000;
  assert (frozen->'directPayouts'->0->>'amount')::numeric = 50000;
  perform set_config('request.jwt.claim.sub', crew_id::text, true);
  personal := public.get_payroll_snapshot(period, admin_id);
  assert jsonb_array_length(personal->'users') = 1;
  assert (personal->'users'->0->>'id')::uuid = crew_id;
  assert (personal->'users'->0->>'base_salary')::numeric = 0;
  assert personal->'directPayouts' = '[]'::jsonb;
  assert not has_table_privilege('authenticated', 'public.payroll_snapshots', 'select');

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', '', true);
  update public.users set base_salary = 12000000 where id = admin_id;
  update public.job_assignments set daily_pay = 999999 where id = assigned;
  update public.salary_periods set status = 'PAID' where id = period;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  assert public.get_payroll_snapshot(period) = frozen;
  update public.salary_periods set status = 'DRAFT', is_locked = false where id = period;
  assert not exists (select 1 from public.payroll_snapshots where period_id = period);
  perform public.approve_salary_period(period, 'Admin');
  assert (public.get_payroll_snapshot(period)->'users'->0->>'base_salary')::numeric = 12000000;
end;
$$;
rollback;
