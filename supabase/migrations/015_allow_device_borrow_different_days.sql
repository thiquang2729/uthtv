-- Migration 015: Cho phép mượn cùng một thiết bị ở các ngày khác nhau (chỉ chặn trùng trong cùng một ngày)
-- Date: 2026-11-22

-- 1. Xóa unique index cũ chỉ cho phép 1 phiếu BORROWED toàn cục trên mỗi device_id
DROP INDEX IF EXISTS public.idx_unique_active_device_borrowed;

-- 2. Cập nhật trigger kiểm tra khi tạo phiếu mượn thiết bị:
-- Chỉ chặn khi thiết bị đang bảo trì/ngừng sử dụng HOẶC đã có người mượn trong CÙNG NGÀY của Job đó.
CREATE OR REPLACE FUNCTION public.check_device_assignment_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_device public.devices%ROWTYPE;
  v_job_date DATE;
BEGIN
  SELECT * INTO v_device FROM public.devices WHERE id = new.device_id;
  IF NOT FOUND OR NOT v_device.is_active THEN
    RAISE EXCEPTION 'Thiết bị không tồn tại hoặc đã ngừng sử dụng' USING ERRCODE = 'P0001';
  END IF;

  IF v_device.status IN ('MAINTENANCE', 'RETIRED') THEN
    RAISE EXCEPTION 'Thiết bị đang bảo trì hoặc đã ngừng sử dụng' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = new.operator_id AND u.is_active) THEN
    RAISE EXCEPTION 'Người nhận thiết bị không tồn tại hoặc đã bị khóa' USING ERRCODE = 'P0001';
  END IF;

  SELECT j.date INTO v_job_date FROM public.jobs j WHERE j.id = new.job_id;

  IF new.status = 'BORROWED' AND v_job_date IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.device_assignments da
    JOIN public.jobs j2 ON j2.id = da.job_id
    WHERE da.device_id = new.device_id
      AND da.status = 'BORROWED'
      AND da.is_active = true
      AND j2.date = v_job_date
  ) THEN
    RAISE EXCEPTION 'Thiết bị này đã được mượn cho một Job khác trong cùng ngày!' USING ERRCODE = 'P0001';
  END IF;

  RETURN new;
END;
$$;

-- 3. Cập nhật trigger đồng bộ trạng thái thiết bị khi trả máy:
-- Nếu thiết bị vẫn còn phiếu BORROWED ở ngày khác thì giữ trạng thái IN_USE, khi hết phiếu BORROWED mới về AVAILABLE.
CREATE OR REPLACE FUNCTION public.sync_device_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF tg_op = 'INSERT' AND new.status = 'BORROWED' AND new.is_active THEN
    UPDATE public.devices SET status = 'IN_USE' WHERE id = new.device_id;
  ELSIF tg_op = 'UPDATE' AND old.status = 'BORROWED' AND new.status <> 'BORROWED' THEN
    IF new.status = 'ISSUE' THEN
      UPDATE public.devices SET status = 'MAINTENANCE' WHERE id = new.device_id;
    ELSIF NOT EXISTS (
      SELECT 1 FROM public.device_assignments da
      WHERE da.device_id = new.device_id
        AND da.id <> new.id
        AND da.status = 'BORROWED'
        AND da.is_active = true
    ) THEN
      UPDATE public.devices SET status = 'AVAILABLE' WHERE id = new.device_id AND status = 'IN_USE';
    END IF;
  ELSIF tg_op = 'DELETE' AND old.status = 'BORROWED' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.device_assignments da
      WHERE da.device_id = old.device_id
        AND da.id <> old.id
        AND da.status = 'BORROWED'
        AND da.is_active = true
    ) THEN
      UPDATE public.devices SET status = 'AVAILABLE' WHERE id = old.device_id AND status = 'IN_USE';
    END IF;
  END IF;
  RETURN coalesce(new, old);
END;
$$;
