-- Migration 017: Thêm phân loại nguồn thiết bị bàn giao (Media / Cá nhân)
-- và hỗ trợ chính sách tăng 15% thù lao Job cho nhân sự sử dụng thiết bị cá nhân

ALTER TABLE public.device_assignments
  ADD COLUMN IF NOT EXISTS ownership_type TEXT NOT NULL DEFAULT 'UTH_MEDIA';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'device_assignments_ownership_type_check'
  ) THEN
    ALTER TABLE public.device_assignments
      ADD CONSTRAINT device_assignments_ownership_type_check
      CHECK (ownership_type IN ('UTH_MEDIA', 'PERSONAL'));
  END IF;
END $$;

COMMENT ON COLUMN public.device_assignments.ownership_type IS 'Nguồn gốc thiết bị bàn giao: UTH_MEDIA (thiết bị Media) hoặc PERSONAL (thiết bị cá nhân của nhân sự, hưởng tăng 15% thù lao Job)';
