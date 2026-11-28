-- =============================================================================
-- Migration 006: Tính năng Feedback người dùng (Báo lỗi, Góp ý, Thêm tính năng)
-- - Mọi user đều có thể gửi feedback (kèm tối đa 3 ảnh upload lên Storage)
-- - User thường xem được lịch sử feedback của chính mình
-- - Chỉ tài khoản Thống Trị (SUPER_ADMIN) xem được toàn bộ & cập nhật trạng thái
-- - 2 trạng thái xử lý: RECEIVED (Đã tiếp nhận), RESOLVED (Đã xử lý)
-- =============================================================================

create table if not exists public.user_feedbacks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  category text not null check (category in ('BUG', 'SUGGESTION', 'FEATURE')),
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  content text not null check (length(trim(content)) > 0 and length(content) <= 3000),
  image_urls text[] not null default '{}'::text[] check (coalesce(array_length(image_urls, 1), 0) <= 3),
  status text not null default 'RECEIVED' check (status in ('RECEIVED', 'RESOLVED')),
  resolved_by uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_feedbacks_user_created
  on public.user_feedbacks (user_id, created_at desc);

create index if not exists idx_user_feedbacks_status_created
  on public.user_feedbacks (status, created_at desc);

create index if not exists idx_user_feedbacks_category_created
  on public.user_feedbacks (category, created_at desc);

alter table public.user_feedbacks enable row level security;

drop policy if exists "allow_select_own_or_super_admin_feedbacks" on public.user_feedbacks;
create policy "allow_select_own_or_super_admin_feedbacks"
  on public.user_feedbacks
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists "allow_insert_own_feedback" on public.user_feedbacks;
create policy "allow_insert_own_feedback"
  on public.user_feedbacks
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'RECEIVED'
    and resolved_by is null
    and resolved_at is null
  );

drop policy if exists "allow_super_admin_update_feedback" on public.user_feedbacks;
create policy "allow_super_admin_update_feedback"
  on public.user_feedbacks
  for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- =============================================================================
-- Supabase Storage bucket cho ảnh đính kèm Feedback
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'feedback-images',
  'feedback-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "allow_read_feedback_images" on storage.objects;
create policy "allow_read_feedback_images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'feedback-images');

drop policy if exists "allow_authenticated_upload_own_feedback_images" on storage.objects;
create policy "allow_authenticated_upload_own_feedback_images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'feedback-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "allow_delete_own_or_super_admin_feedback_images" on storage.objects;
create policy "allow_delete_own_or_super_admin_feedback_images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'feedback-images'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_super_admin()
    )
  );

-- Làm mới bộ nhớ đệm schema của PostgREST ngay lập tức
notify pgrst, 'reload schema';
