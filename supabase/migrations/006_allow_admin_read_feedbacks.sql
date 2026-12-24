-- ==============================================================================
-- MIGRATION 006: MỞ QUYỀN CHỈ ĐỌC GÓP Ý (user_feedbacks) CHO ROLE ADMIN (BAN QUẢN LÝ)
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Quy tắc phân quyền:
--   - SELECT: Chính chủ (user_id = auth.uid()), ADMIN (Ban Quản Lý) và SUPER_ADMIN (Thống Trị)
--   - UPDATE: Chỉ SUPER_ADMIN (Thống Trị) được đổi trạng thái RECEIVED <-> RESOLVED
-- ==============================================================================

begin;

drop policy if exists "allow_select_own_or_super_admin_feedbacks" on public.user_feedbacks;
drop policy if exists "allow_select_own_or_admin_feedbacks" on public.user_feedbacks;
create policy "allow_select_own_or_admin_feedbacks"
  on public.user_feedbacks
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Giữ chặt quyền cập nhật trạng thái xử lý chỉ dành riêng cho SUPER_ADMIN
drop policy if exists "allow_super_admin_update_feedback" on public.user_feedbacks;
create policy "allow_super_admin_update_feedback"
  on public.user_feedbacks
  for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

commit;

notify pgrst, 'reload schema';
