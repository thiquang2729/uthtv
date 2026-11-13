-- Migration 007: Thêm cột lưu đường dẫn thư mục Google Drive cho Jobs
-- Date: 2026-11-13

alter table public.jobs add column if not exists drive_folder_url text;

comment on column public.jobs.drive_folder_url is 'Đường dẫn thư mục Google Drive lưu trữ / nộp sản phẩm cho Job';
