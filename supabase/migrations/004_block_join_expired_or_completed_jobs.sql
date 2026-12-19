-- ==============================================================================
-- MIGRATION 004: CHẶN THAM GIA / PHÂN CÔNG VÀO JOB ĐÃ QUA NGÀY HOẶC ĐÃ XONG JOB
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Dùng ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) ở phía server
-- nên không thể lách bằng cách chỉnh đồng hồ máy khách hay gọi API trực tiếp.
-- ==============================================================================

create or replace function public.guard_job_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_active_count integer;
  v_today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_effective_end_date date;
  v_end_match text[];
  v_parsed_end date;
begin
  select * into v_job from public.jobs where id = new.job_id;
  if not found or not v_job.is_active then
    raise exception 'Job không tồn tại hoặc đã bị xóa!' using errcode = 'P0001';
  end if;

  -- Chỉ kiểm tra khóa ngày / trạng thái hoàn thành đối với phiên người dùng thật (cho phép seed/migration backend)
  if auth.uid() is not null then
    if v_job.status = 'COMPLETED' then
      raise exception 'Job này đã hoàn thành (Xong Job), không thể nhận thêm nhân sự tham gia!' using errcode = 'P0001';
    end if;

    v_effective_end_date := coalesce(v_job.end_date, v_job.date);
    if v_job.end_date is null and v_job.shift_time is not null then
      v_end_match := regexp_match(v_job.shift_time, 'Đến\s+(\d{2})/(\d{2})/(\d{4})', 'i');
      if v_end_match is not null then
        begin
          v_parsed_end := make_date(
            v_end_match[3]::integer,
            v_end_match[2]::integer,
            v_end_match[1]::integer
          );
          if v_parsed_end > v_effective_end_date then
            v_effective_end_date := v_parsed_end;
          end if;
        exception when others then
          null;
        end;
      end if;
    end if;

    if v_effective_end_date < v_today_vn then
      raise exception 'Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!' using errcode = 'P0001';
    end if;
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
