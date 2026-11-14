-- Migration 009: Add level and max_participants to jobs
-- Date: 2026-11-14

ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'OTHER';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS max_participants INTEGER NULL DEFAULT NULL;

COMMENT ON COLUMN public.jobs.level IS 'Phân cấp độ Job: LEVEL_1, LEVEL_2 hoặc OTHER (Khác)';
COMMENT ON COLUMN public.jobs.max_participants IS 'Số lượng nhân sự tối đa có thể tham gia vào Job (null = không giới hạn)';
