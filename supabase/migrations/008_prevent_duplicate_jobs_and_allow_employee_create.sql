-- Migration 008: Ngăn chặn tạo trùng lặp Job và cho phép Nhân viên (Member) tạo Job
-- Date: 2026-11-13

-- 1. Unique index chống trùng lặp theo Ngày và Tên Job (không phân biệt hoa thường và khoảng trắng thừa)
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_unique_active_date_title 
ON public.jobs (date, lower(trim(title))) 
WHERE is_active = true;

-- 2. Cập nhật RLS Policy: Cho phép thành viên (is_member) được tạo Job và tự gán phân công
DROP POLICY IF EXISTS jobs_insert ON public.jobs;
CREATE POLICY jobs_insert ON public.jobs 
FOR INSERT TO authenticated 
WITH CHECK (public.is_member());

-- Cho phép thành viên tạo phân công (khi tự gán vào Job mới tạo)
DROP POLICY IF EXISTS job_assignments_insert ON public.job_assignments;
CREATE POLICY job_assignments_insert ON public.job_assignments 
FOR INSERT TO authenticated 
WITH CHECK (public.is_member());

COMMENT ON INDEX public.idx_jobs_unique_active_date_title IS 'Ngăn chặn tạo trùng lặp Job trong cùng một ngày khi còn hoạt động';
