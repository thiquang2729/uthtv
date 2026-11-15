-- Migration 011: Bổ sung hệ thống Check-in / Check-out Dự án (Vị trí sự kiện) & Thiết bị bằng Timemark Google Drive
-- Chỉ khi hoàn tất Check-in + Check-out mới mở khóa nút "Hoàn thành Job" để Thống Trị điền mức lương
-- Date: 2026-11-15

-- 1. Thêm các cột Check-in / Check-out sự kiện vào bảng job_assignments
ALTER TABLE public.job_assignments
  ADD COLUMN IF NOT EXISTS check_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_in_location TEXT,
  ADD COLUMN IF NOT EXISTS check_in_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS check_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_out_location TEXT,
  ADD COLUMN IF NOT EXISTS check_out_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_super_admin_override BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Thêm các cột Check-in / Check-out Timemark vào bảng device_assignments
ALTER TABLE public.device_assignments
  ADD COLUMN IF NOT EXISTS check_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_in_location TEXT,
  ADD COLUMN IF NOT EXISTS check_in_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS check_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_out_location TEXT,
  ADD COLUMN IF NOT EXISTS check_out_proof_url TEXT;

-- 3. Cập nhật trigger bảo vệ device_assignments để cho phép người mượn (operator) cập nhật thông tin Check-in / Check-out Timemark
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
     OR new.is_active IS DISTINCT FROM old.is_active THEN
    RAISE EXCEPTION 'Bạn chỉ được phép Check-in, Check-out Timemark và xác nhận hoàn trả thiết bị!' USING ERRCODE = '42501';
  END IF;

  RETURN new;
END;
$$;

-- 4. Tạo trigger bảo vệ job_assignments khi nhân viên tự cập nhật Check-in / Check-out và bấm "Hoàn thành Job"
CREATE OR REPLACE FUNCTION public.protect_job_assignment_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN new;
  END IF;

  -- Nhân viên chỉ được cập nhật phân công của chính mình
  IF old.user_id <> auth.uid() OR new.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Bạn chỉ có thể Check-in / Check-out phần việc của chính mình!' USING ERRCODE = '42501';
  END IF;

  -- Nhân viên tuyệt đối không được tự sửa mức lương (daily_pay), job_id hoặc role
  IF new.daily_pay IS DISTINCT FROM old.daily_pay
     OR new.job_id IS DISTINCT FROM old.job_id
     OR new.role IS DISTINCT FROM old.role
     OR new.is_active IS DISTINCT FROM old.is_active
     OR new.is_super_admin_override IS DISTINCT FROM old.is_super_admin_override THEN
    RAISE EXCEPTION 'Nhân viên không có quyền tự thay đổi mức thù lao hoặc thông tin phân công gốc!' USING ERRCODE = '42501';
  END IF;

  -- Nếu nhân viên chuyển trạng thái sang APPROVED (Hoàn thành Job), bắt buộc phải có đủ Check-in và Check-out sự kiện
  IF new.status = 'APPROVED' AND old.status <> 'APPROVED' THEN
    IF coalesce(trim(new.check_in_proof_url), '') = '' OR coalesce(trim(new.check_out_proof_url), '') = '' THEN
      RAISE EXCEPTION 'Bắt buộc phải hoàn tất Check-in và Check-out (kèm link Timemark Drive) trước khi ấn Hoàn thành Job!' USING ERRCODE = 'P0001';
    END IF;
    IF new.completed_at IS NULL THEN
      new.completed_at := now();
    END IF;
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_job_assignment_update ON public.job_assignments;
CREATE TRIGGER trg_protect_job_assignment_update
BEFORE UPDATE ON public.job_assignments
FOR EACH ROW EXECUTE FUNCTION public.protect_job_assignment_update();

-- 5. Cập nhật RLS policy cho phép nhân viên cập nhật Check-in / Check-out trên job_assignments của chính mình
DROP POLICY IF EXISTS job_assignments_update ON public.job_assignments;
CREATE POLICY job_assignments_update ON public.job_assignments
FOR UPDATE TO authenticated
USING (
  public.is_admin()
  OR (user_id = auth.uid() AND public.is_member())
)
WITH CHECK (
  public.is_admin()
  OR (user_id = auth.uid() AND public.is_member())
);
