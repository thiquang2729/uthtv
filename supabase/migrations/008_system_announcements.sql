-- ==============================================================================
-- MIGRATION 008: HỆ THỐNG THÔNG BÁO NỘI BỘ & CẬP NHẬT ỨNG DỤNG (ANNOUNCEMENTS)
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Tính năng:
--   1. Bảng public.system_announcements:
--      - Lưu thông báo nội bộ (GENERAL: ADMIN & SUPER_ADMIN) và
--        thông báo cập nhật mới ứng dụng (APP_UPDATE: chỉ SUPER_ADMIN).
--      - Chọn đối tượng: ALL (tất cả) hoặc DEPARTMENTS (chọn 1 hoặc nhiều ban).
--      - Cài đặt ngày/giờ bắt đầu hiển thị (publish_at) và tùy chọn kết thúc (expires_at).
--   2. Bảng public.system_announcement_reads:
--      - Ghi nhận từng người dùng đã xem/đóng popup 1 lần duy nhất và đồng bộ với cái chuông.
--   3. RLS chặt chẽ theo vai trò (ADMIN chỉ tạo/sửa/xóa GENERAL; SUPER_ADMIN quản lý tất cả).
--   4. Gắn trigger Audit Logs & bật Supabase Realtime cho system_announcements.
-- ==============================================================================

begin;

-- 1. Bảng thông báo & cập nhật ứng dụng
create table if not exists public.system_announcements (
  id uuid not null default extensions.uuid_generate_v4(),
  title text not null,
  content text not null,
  category text not null default 'GENERAL',
  app_version text null,
  target_scope text not null default 'ALL',
  target_departments text[] not null default '{}',
  publish_at timestamptz not null default now(),
  expires_at timestamptz null,
  is_active boolean not null default true,
  created_by uuid null,
  created_by_name text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint system_announcements_pkey primary key (id),
  constraint system_announcements_created_by_fkey
    foreign key (created_by) references public.users (id) on delete set null,
  constraint system_announcements_category_check
    check (category in ('GENERAL', 'APP_UPDATE')),
  constraint system_announcements_target_scope_check
    check (target_scope in ('ALL', 'DEPARTMENTS')),
  constraint system_announcements_dates_check
    check (expires_at is null or expires_at > publish_at)
);

create index if not exists idx_system_announcements_publish_at
  on public.system_announcements (publish_at desc);
create index if not exists idx_system_announcements_active_publish
  on public.system_announcements (is_active, publish_at desc);

-- 2. Bảng ghi nhận người dùng đã xem thông báo
create table if not exists public.system_announcement_reads (
  id uuid not null default extensions.uuid_generate_v4(),
  announcement_id uuid not null,
  user_id uuid not null,
  read_at timestamptz not null default now(),
  constraint system_announcement_reads_pkey primary key (id),
  constraint system_announcement_reads_announcement_fkey
    foreign key (announcement_id) references public.system_announcements (id) on delete cascade,
  constraint system_announcement_reads_user_fkey
    foreign key (user_id) references public.users (id) on delete cascade,
  constraint system_announcement_reads_unique unique (announcement_id, user_id)
);

create index if not exists idx_system_announcement_reads_user
  on public.system_announcement_reads (user_id, announcement_id);

-- 3. Hàm kiểm tra user có thuộc phạm vi nhận thông báo hay không
create or replace function public.user_matches_announcement_target(
  p_user_id uuid,
  p_target_scope text,
  p_target_departments text[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when coalesce(p_target_scope, 'ALL') = 'ALL' then true
      when p_target_departments is null or array_length(p_target_departments, 1) is null then false
      else exists (
        select 1
        from public.users u
        where u.id = p_user_id
          and u.is_active = true
          and exists (
            select 1
            from unnest(string_to_array(coalesce(u.department, ''), ',')) as dept
            where upper(trim(dept)) = any (
              select upper(trim(td)) from unnest(p_target_departments) as td
            )
          )
      )
    end;
$$;

revoke execute on function public.user_matches_announcement_target(uuid, text, text[]) from public, anon;
grant execute on function public.user_matches_announcement_target(uuid, text, text[]) to authenticated;

-- 4. Bật RLS & phân quyền cho system_announcements
alter table public.system_announcements enable row level security;
alter table public.system_announcement_reads enable row level security;

drop policy if exists "allow_select_system_announcements" on public.system_announcements;
create policy "allow_select_system_announcements"
  on public.system_announcements
  for select
  to authenticated
  using (
    public.is_admin()
    or (
      public.is_member()
      and is_active = true
      and publish_at <= now()
      and public.user_matches_announcement_target(auth.uid(), target_scope, target_departments)
    )
  );

drop policy if exists "allow_insert_system_announcements" on public.system_announcements;
create policy "allow_insert_system_announcements"
  on public.system_announcements
  for insert
  to authenticated
  with check (
    public.is_super_admin()
    or (public.is_admin() and category = 'GENERAL')
  );

drop policy if exists "allow_update_system_announcements" on public.system_announcements;
create policy "allow_update_system_announcements"
  on public.system_announcements
  for update
  to authenticated
  using (
    public.is_super_admin()
    or (public.is_admin() and category = 'GENERAL')
  )
  with check (
    public.is_super_admin()
    or (public.is_admin() and category = 'GENERAL')
  );

drop policy if exists "allow_delete_system_announcements" on public.system_announcements;
create policy "allow_delete_system_announcements"
  on public.system_announcements
  for delete
  to authenticated
  using (
    public.is_super_admin()
    or (public.is_admin() and category = 'GENERAL')
  );

-- 5. Phân quyền cho system_announcement_reads
drop policy if exists "allow_select_announcement_reads" on public.system_announcement_reads;
create policy "allow_select_announcement_reads"
  on public.system_announcement_reads
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "allow_insert_own_announcement_reads" on public.system_announcement_reads;
create policy "allow_insert_own_announcement_reads"
  on public.system_announcement_reads
  for insert
  to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "allow_update_own_announcement_reads" on public.system_announcement_reads;
create policy "allow_update_own_announcement_reads"
  on public.system_announcement_reads
  for update
  to authenticated
  using (user_id = auth.uid() and public.is_member())
  with check (user_id = auth.uid() and public.is_member());

-- 6. Trigger tự động cập nhật updated_at & ghi Audit Logs (nếu hàm có sẵn)
create or replace function public.touch_system_announcements_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_system_announcements_updated_at on public.system_announcements;
create trigger trg_touch_system_announcements_updated_at
  before update on public.system_announcements
  for each row
  execute function public.touch_system_announcements_updated_at();

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'log_system_audit'
  ) then
    drop trigger if exists trg_audit_system_announcements on public.system_announcements;
    create trigger trg_audit_system_announcements
      after insert or update or delete on public.system_announcements
      for each row
      execute function public.log_system_audit();
  end if;
end;
$$;

-- 7. Bật Supabase Realtime cho public.system_announcements
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'system_announcements'
     ) then
    alter publication supabase_realtime add table public.system_announcements;
  end if;
exception
  when duplicate_object then null;
  when insufficient_privilege then null;
end;
$$;

commit;

notify pgrst, 'reload schema';
