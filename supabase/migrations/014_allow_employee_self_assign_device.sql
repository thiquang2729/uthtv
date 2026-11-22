-- Migration 014: Cho phép nhân sự tham gia trong Ekip của Job tự chọn / mượn thiết bị
-- Date: 2026-11-22

DROP POLICY IF EXISTS device_assignments_insert ON public.device_assignments;
CREATE POLICY device_assignments_insert ON public.device_assignments
FOR INSERT TO authenticated
WITH CHECK (
  public.is_admin()
  OR (
    public.is_member()
    AND operator_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.job_assignments ja
      WHERE ja.job_id = device_assignments.job_id
        AND ja.user_id = auth.uid()
        AND ja.is_active = true
        AND ja.status <> 'REJECTED'
    )
  )
);
