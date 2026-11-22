-- Migration 012: Khắc phục lỗ hổng Single-Session RLS, phân quyền Check-in/Check-out của Admin và bảo vệ phiếu thiết bị
-- Date: 2026-11-22

-- 1. Thắt chặt kiểm tra Single-Session trong current_app_role():
-- Nếu user đã có session_token trong DB thì request bắt buộc phải gửi header x-uth-session khớp với session_token đó.
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.role
  FROM public.users u
  WHERE u.id = auth.uid()
    AND u.is_active = true
    AND (
      u.session_token IS NULL
      OR u.session_token = public.request_session_token()
    )
    AND (u.session_expires_at IS NULL OR u.session_expires_at > now());
$$;

-- 2. Khôi phục kiểm tra bảo vệ handover_note và trạng thái phiếu đã đóng trong protect_device_assignment_update()
-- Đồng thời vẫn cho phép người mượn bổ sung link Timemark (check_in / check_out) nếu phiếu thiếu minh chứng.
CREATE OR REPLACE FUNCTION public.protect_device_assignment_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF new.status <> 'BORROWED' AND old.status = 'BORROWED' AND new.return_date IS NULL THEN
    new.return_date := now();
  END IF;

  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN new;
  END IF;

  IF new.job_id IS DISTINCT FROM old.job_id
     OR new.device_id IS DISTINCT FROM old.device_id
     OR new.operator_id IS DISTINCT FROM old.operator_id
     OR new.borrow_date IS DISTINCT FROM old.borrow_date
     OR new.shift_time IS DISTINCT FROM old.shift_time
     OR new.handover_note IS DISTINCT FROM old.handover_note
     OR new.is_active IS DISTINCT FROM old.is_active THEN
    RAISE EXCEPTION 'Bạn chỉ được phép Check-in, Check-out Timemark và xác nhận hoàn trả thiết bị!' USING ERRCODE = '42501';
  END IF;

  -- Không cho phép mở lại phiếu đã hoàn trả về trạng thái BORROWED
  IF old.status <> 'BORROWED' AND new.status = 'BORROWED' THEN
    RAISE EXCEPTION 'Phiếu bàn giao này đã được đóng, không thể chuyển lại trạng thái đang mượn!' USING ERRCODE = '42501';
  END IF;

  RETURN new;
END;
$$;

-- 3. Sửa check_job_period_unlocked():
-- Cho phép Admin tham gia Ekip (với daily_pay = 0) và tự Check-in / Check-out / Hoàn thành Job.
-- Chỉ bắt buộc quyền SUPER_ADMIN khi gán mới hoặc thay đổi mức thù lao (daily_pay) của tài khoản ADMIN.
CREATE OR REPLACE FUNCTION public.check_job_period_unlocked()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_date DATE;
  v_is_pay_change BOOLEAN := FALSE;
BEGIN
  SELECT j.date INTO v_date FROM public.jobs j WHERE j.id = coalesce(new.job_id, old.job_id);
  IF v_date IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.salary_periods p
    WHERE p.month = extract(month FROM v_date)::int
      AND p.year = extract(year FROM v_date)::int
      AND (p.is_locked OR p.status = 'APPROVED')
  ) THEN
    RAISE EXCEPTION 'Bảng lương của tháng này đã được duyệt và khóa sổ, không thể thay đổi chấm công!'
      USING ERRCODE = 'P0001';
  END IF;

  IF tg_op = 'INSERT' THEN
    v_is_pay_change := coalesce(new.daily_pay, 0) > 0;
  ELSIF tg_op = 'UPDATE' THEN
    v_is_pay_change := coalesce(new.daily_pay, 0) IS DISTINCT FROM coalesce(old.daily_pay, 0);
  END IF;

  IF v_is_pay_change AND EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = coalesce(new.user_id, old.user_id)
      AND u.role = 'ADMIN'
  ) AND auth.uid() IS NOT NULL AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Chỉ Thống Trị (Super Admin) mới có quyền gán hoặc chỉnh sửa thù lao Job của Admin!'
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(new, old);
END;
$$;
