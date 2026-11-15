-- Migration 010: Cho phép Nhân viên (Member) tự tham gia dự án (Job), hủy đăng ký khi chưa duyệt và nộp sản phẩm
-- Date: 2026-11-15

-- 1. Đảm bảo thành viên (is_member) có thể tự tham gia vào dự án / Job (tạo phân công)
DROP POLICY IF EXISTS job_assignments_insert ON public.job_assignments;
CREATE POLICY job_assignments_insert ON public.job_assignments
FOR INSERT TO authenticated
WITH CHECK (public.is_member());

-- 2. Cho phép nhân viên tự hủy tham gia / rời dự án khi trạng thái chưa được duyệt hoàn thành (status <> 'APPROVED')
DROP POLICY IF EXISTS job_assignments_delete ON public.job_assignments;
CREATE POLICY job_assignments_delete ON public.job_assignments
FOR DELETE TO authenticated
USING (
  public.is_admin()
  OR (user_id = auth.uid() AND status <> 'APPROVED' AND public.is_member())
);

-- 3. Cho phép thành viên nộp sản phẩm bàn giao Media vào dự án / Job
DROP POLICY IF EXISTS job_media_deliverables_insert ON public.job_media_deliverables;
CREATE POLICY job_media_deliverables_insert ON public.job_media_deliverables
FOR INSERT TO authenticated
WITH CHECK (public.is_member());
