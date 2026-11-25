-- Migration 016: Tạo bảng cấu hình định mức thù lao cho từng Cấp Độ Job (Job Level Rates)
-- Cho phép Ban Quản Lý và Thống Trị thiết lập số tiền nhận được tự động khi hoàn thành Job
-- Date: 2026-11-26

CREATE TABLE IF NOT EXISTS public.job_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NULL,
  default_pay NUMERIC(12, 2) NOT NULL DEFAULT 0,
  color TEXT NULL DEFAULT 'blue',
  icon TEXT NULL DEFAULT '⭐',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.job_levels IS 'Bảng danh mục và định mức tiền thù lao cho các cấp độ Job (Level 1, Level 2, v.v.)';
COMMENT ON COLUMN public.job_levels.code IS 'Mã định danh cấp độ: LEVEL_1, LEVEL_2, OTHER, v.v.';
COMMENT ON COLUMN public.job_levels.default_pay IS 'Mức thù lao mặc định (VNĐ) nhân sự nhận được khi hoàn thành ca Job';

-- Bật Row Level Security (RLS)
ALTER TABLE public.job_levels ENABLE ROW LEVEL SECURITY;

-- Cho phép tất cả người dùng (authenticated) đọc danh mục cấp độ Job
DROP POLICY IF EXISTS "Allow all users to view active job levels" ON public.job_levels;
CREATE POLICY "Allow all users to view active job levels"
ON public.job_levels FOR SELECT
TO authenticated, anon
USING (true);

-- Chỉ Ban Quản Lý (Admin) hoặc Thống Trị (Super Admin) mới được thêm/sửa/xóa mức tiền Job
DROP POLICY IF EXISTS "Allow admins to manage job levels" ON public.job_levels;
CREATE POLICY "Allow admins to manage job levels"
ON public.job_levels FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Khởi tạo dữ liệu mẫu ban đầu (Seed initial job levels)
INSERT INTO public.job_levels (code, name, description, default_pay, color, icon, sort_order)
VALUES
  ('LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao', 300000, 'gold', '⭐', 1),
  ('LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)', 'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ', 200000, 'blue', '🔷', 2),
  ('OTHER', 'Khác / Sự kiện bổ sung', 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn', 150000, 'default', '⚪', 3)
ON CONFLICT (code) DO NOTHING;
