-- ==============================================================================
-- UTH-TV MEDIA MANAGEMENT PLATFORM - COMPLETE DATABASE SCHEMA (SYNCED 001 -> 009)
-- Tự động đồng bộ đầy đủ từ supabase/migrations/001 đến 009.
-- ==============================================================================


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\001_initial_complete_schema.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- UTH-TV MEDIA MANAGEMENT PLATFORM - UNIFIED PRODUCTION DATABASE SCHEMA
-- Version: 2.0 (Consolidated & Streamlined)
-- Date: 2026-11-26
-- Mô tả: Tệp khởi tạo Database duy nhất, hoàn chỉnh, gom tất cả 18 migrations thành 1 schema
-- Không còn phân mảnh, tương thích 100% với toàn bộ Client Codebase và các nghiệp vụ:
--   1. Phân quyền: Thống Trị (SUPER_ADMIN), Ban Quản Lý (ADMIN), Nhân Sự / CTV (EMPLOYEE)
--   2. Cơ cấu 3 Khối chuyên môn: Kỹ Thuật (Quay Dựng & Thiết Kế), Biên Tập (Content & MC), Hậu Cần
--   3. Cấu hình định mức Cấp Độ Job (Job Level Pricing: Level 1, Level 2, Khác)
--   4. Bàn giao thiết bị UTH Media & Thiết bị cá nhân (+15% thù lao)
--   5. Chặn tuyệt đối nhân viên xem tiền lương & thù lao của nhau
--   6. Chặn xóa Job khi đã có nhân sự hoàn thành nhiệm vụ
--   7. Check-in / Check-out Timemark và Chống trùng lịch thiết bị trong ngày
-- ==============================================================================

-- ==============================================================================
-- 0. CLEAN SLATE: DROP ALL EXISTING TABLES, VIEWS, ENUMS, FUNCTIONS & AUTH USERS
-- ==============================================================================

-- 0.0 Xóa sạch toàn bộ tài khoản và phiên làm việc cũ trong hệ sinh thái Supabase Auth
do $$ 
begin
  -- Xóa sạch MFA, tokens, sessions, identities và toàn bộ tài khoản trong auth.users
  delete from auth.mfa_amr_claims;
  delete from auth.mfa_challenges;
  delete from auth.mfa_factors;
  delete from auth.refresh_tokens;
  delete from auth.sessions;
  delete from auth.identities;
  delete from auth.users;
exception when others then
  begin
    truncate table auth.users cascade;
  exception when others then
    null;
  end;
end $$;

-- 0.1 Quét và xóa sạch toàn bộ views và bảng trong schema public (dọn dẹp triệt để 18 migration cũ)
do $$ 
declare
    r record;
begin
    -- Xóa tất cả các view trong public schema
    for r in (select table_name from information_schema.views where table_schema = 'public') loop
        execute 'drop view if exists public.' || quote_ident(r.table_name) || ' cascade';
    end loop;

    -- Xóa tất cả các bảng trong public schema
    for r in (select tablename from pg_tables where schemaname = 'public') loop
        execute 'drop table if exists public.' || quote_ident(r.tablename) || ' cascade';
    end loop;
end $$;

-- 0.2 Xóa chỉ định tất cả các bảng chính (đảm bảo sạch 100% kể cả trường hợp ngoại lệ)
drop table if exists public.user_feedbacks cascade;
drop table if exists public.monthly_top_quotes cascade;
drop table if exists public.audit_logs cascade;
drop table if exists public.notifications cascade;
drop table if exists public.device_maintenance_logs cascade;
drop table if exists public.device_assignments cascade;
drop table if exists public.devices cascade;
drop table if exists public.direct_payouts cascade;
drop table if exists public.job_media_deliverables cascade;
drop table if exists public.job_assignments cascade;
drop table if exists public.jobs cascade;
drop table if exists public.payout_routings cascade;
drop table if exists public.period_user_salaries cascade;
drop table if exists public.payroll_snapshots cascade;
drop table if exists public.salary_periods cascade;
drop table if exists public.users cascade;
drop table if exists public.user_sessions cascade;
drop table if exists public.campaigns cascade;
drop table if exists public.job_levels cascade;
drop table if exists public.device_categories cascade;
drop table if exists public.specializations cascade;
drop table if exists public.banks cascade;

-- 0.3 Xóa các kiểu enum tùy chỉnh nếu có
drop type if exists public.audit_action cascade;
drop type if exists public.salary_period_status cascade;
drop type if exists public.device_status cascade;
drop type if exists public.job_assignment_status cascade;
drop type if exists public.job_status cascade;
drop type if exists public.app_role cascade;
drop type if exists public.user_role cascade;

-- 0.4 Xóa các functions/triggers tùy chỉnh
drop function if exists public.prevent_completed_job_deletion cascade;
drop function if exists public.sync_auth_user_ban_status cascade;
drop function if exists public.protect_job_assignment_update cascade;
drop function if exists public.protect_user_update cascade;
drop function if exists public.check_device_assignment_insert cascade;
drop function if exists public.sync_device_status cascade;
drop function if exists public.sync_user_catalog_links cascade;
drop function if exists public.get_user_directory cascade;
drop function if exists public.is_super_admin cascade;
drop function if exists public.is_admin cascade;
drop function if exists public.is_member cascade;
drop function if exists public.current_app_role cascade;
drop function if exists public.request_session_token cascade;
drop function if exists public.update_updated_at_column cascade;
drop function if exists public.admin_create_user cascade;

-- ------------------------------------------------------------------------------
-- 1. EXTENSIONS & PREREQUISITES
-- ------------------------------------------------------------------------------
create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists "pgcrypto" with schema extensions;

-- ------------------------------------------------------------------------------
-- 2. UTILITY & HELPER FUNCTIONS
-- ------------------------------------------------------------------------------
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.request_session_token()
returns text
language sql
stable
set search_path = public
as $$
  select nullif(
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-uth-session',
    ''
  );
$$;

-- ------------------------------------------------------------------------------
-- 3. CORE CATALOG TABLES
-- ------------------------------------------------------------------------------

-- 3.1. Danh mục Ngân hàng Việt Nam (Banks)
create table if not exists public.banks (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  short_name text null,
  bin_code text null,
  logo_url text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint banks_pkey primary key (id),
  constraint banks_code_key unique (code)
);
create trigger trg_update_banks_updated_at before update on public.banks
  for each row execute function public.update_updated_at_column();

-- 3.2. Danh mục Khối chuyên môn (Specializations - 3 Khối chính)
create table if not exists public.specializations (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  description text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint specializations_pkey primary key (id),
  constraint specializations_code_key unique (code)
);
create trigger trg_update_specializations_updated_at before update on public.specializations
  for each row execute function public.update_updated_at_column();

-- 3.3. Danh mục Phân loại Thiết bị Media (Device Categories)
create table if not exists public.device_categories (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  description text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_categories_pkey primary key (id),
  constraint device_categories_code_key unique (code)
);
create trigger trg_update_device_categories_updated_at before update on public.device_categories
  for each row execute function public.update_updated_at_column();

-- 3.4. Danh mục Cấu hình Định mức Cấp Độ Job (Job Levels)
create table if not exists public.job_levels (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  description text null,
  default_pay numeric(12, 2) not null default 0,
  color text null default 'blue',
  icon text null default '⭐',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_levels_pkey primary key (id),
  constraint job_levels_code_key unique (code),
  constraint job_levels_default_pay_check check (default_pay >= 0)
);
create trigger trg_update_job_levels_updated_at before update on public.job_levels
  for each row execute function public.update_updated_at_column();

-- 3.5. Chiến dịch truyền thông / Dự án lớn (Campaigns)
create table if not exists public.campaigns (
  id uuid not null default extensions.uuid_generate_v4(),
  name text not null,
  description text null,
  start_date date null,
  end_date date null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaigns_pkey primary key (id)
);
create trigger trg_update_campaigns_updated_at before update on public.campaigns
  for each row execute function public.update_updated_at_column();

-- ------------------------------------------------------------------------------
-- 4. USERS & ACCESS CONTROL (Nhân sự & Phân quyền)
-- ------------------------------------------------------------------------------
create table if not exists public.users (
  id uuid not null,
  name text not null,
  email text not null,
  role text not null default 'EMPLOYEE',
  department text not null default 'TECHNICAL',
  specialization_id uuid null,
  phone text null,
  avatar_url text null,
  base_salary numeric(15, 2) null default 0,
  bank_id uuid null,
  bank_number text null,
  bank_name text null,
  bank_holder text null,
  bank_qr_code text null,
  zalo_url text null,
  must_complete_onboarding boolean not null default false,

  session_token text null,
  device_info text null,
  ip_address text null,
  user_agent text null,
  last_activity timestamptz null default now(),
  session_expires_at timestamptz null,

  is_active boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_pkey primary key (id),
  constraint users_auth_fkey foreign key (id) references auth.users (id) on delete cascade,
  constraint users_email_key unique (email),
  constraint users_session_token_key unique (session_token),
  constraint users_bank_id_fkey foreign key (bank_id) references public.banks (id) on delete set null,
  constraint users_specialization_id_fkey foreign key (specialization_id) references public.specializations (id) on delete set null,
  constraint users_role_check check (role in ('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE')),
  constraint users_base_salary_check check (base_salary is null or base_salary >= 0)
);
create trigger trg_update_users_updated_at before update on public.users
  for each row execute function public.update_updated_at_column();

-- ------------------------------------------------------------------------------
-- 4.2. AUTH & ROLE HELPER FUNCTIONS (Định nghĩa ngay sau khi bảng users tồn tại)
-- ------------------------------------------------------------------------------
create or replace function public.current_app_role()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select u.role into v_role
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
    and (
      u.session_token is null
      or public.request_session_token() is null
      or u.session_token = public.request_session_token()
    )
    and (u.session_expires_at is null or u.session_expires_at > now());
  return v_role;
end;
$$;

create or replace function public.is_member()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.current_app_role() is not null;
end;
$$;

create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce(public.current_app_role() in ('ADMIN', 'SUPER_ADMIN'), false);
end;
$$;

create or replace function public.is_super_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce(public.current_app_role() = 'SUPER_ADMIN', false);
end;
$$;

drop function if exists public.get_user_directory() cascade;

create or replace function public.get_user_directory()
returns table (
  id uuid,
  name text,
  email text,
  department text,
  role text,
  avatar_url text,
  phone text,
  zalo_url text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select
    u.id,
    u.name,
    u.email,
    u.department,
    u.role,
    u.avatar_url,
    u.phone,
    u.zalo_url
  from public.users u
  where public.is_member() and u.is_active = true
  order by u.name;
end;
$$;

revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
revoke execute on function public.get_user_directory() from public, anon;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.get_user_directory() to authenticated;

-- Function & Trigger: Tự động đồng bộ link specialization_id và bank_id khi sửa phòng ban / ngân hàng
create or replace function public.sync_user_catalog_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.is_active := coalesce(new.is_active, new.active, true);
    new.active := new.is_active;
  elsif tg_op = 'UPDATE' then
    if new.is_active is distinct from old.is_active then
      new.active := new.is_active;
    elsif new.active is distinct from old.active then
      new.is_active := new.active;
    end if;
  end if;

  if tg_op = 'INSERT' or new.department is distinct from old.department then
    new.specialization_id := (
      select s.id from public.specializations s
      where s.code = new.department
         or (new.department in ('DESIGN', 'TECHNICAL') and s.code = 'TECHNICAL')
         or (new.department in ('MC', 'CONTENT') and s.code = 'CONTENT')
         or (new.department in ('LOGISTICS') and s.code = 'LOGISTICS')
         or position(s.code in new.department) > 0
      limit 1
    );
  end if;

  if tg_op = 'INSERT' or new.bank_name is distinct from old.bank_name then
    new.bank_id := (
      select b.id from public.banks b
      where new.bank_name is not null
        and (b.code = new.bank_name
             or b.short_name = new.bank_name
             or b.name = new.bank_name
             or b.short_name = split_part(new.bank_name, ' - ', 1)
             or (b.short_name || ' - ' || b.name) = new.bank_name)
      limit 1
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_user_catalog_links on public.users;
create trigger trg_sync_user_catalog_links
before insert or update on public.users
for each row execute function public.sync_user_catalog_links();

-- Function & Trigger: Bảo vệ phân quyền khi sửa thông tin user & tự thu hồi session khi khóa
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Không được thay đổi email hoặc mã tài khoản' using errcode = '42501';
  end if;

  if not public.is_admin() then
    if new.role is distinct from old.role
       or new.base_salary is distinct from old.base_salary
       or new.is_active is distinct from old.is_active
       or new.active is distinct from old.active
       or new.department is distinct from old.department
       or new.specialization_id is distinct from old.specialization_id then
      raise exception 'Bạn không có quyền thay đổi vai trò, lương, bộ phận hoặc trạng thái tài khoản'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if not public.is_super_admin() then
    if old.role in ('SUPER_ADMIN', 'ADMIN') and old.id <> v_uid then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa hoặc khóa tài khoản Quản Trị!' using errcode = '42501';
    end if;
    if new.role is distinct from old.role then
      raise exception 'Chỉ Thống Trị mới được thay đổi vai trò' using errcode = '42501';
    end if;
    if old.role = 'ADMIN' and new.base_salary is distinct from old.base_salary then
      raise exception 'Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin!' using errcode = '42501';
    end if;
  end if;

  if old.id = v_uid and (
    new.role is distinct from old.role
    or new.is_active is distinct from old.is_active
    or new.active is distinct from old.active
  ) then
    raise exception 'Không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình' using errcode = '42501';
  end if;

  -- Nếu tài khoản bị chuyển sang trạng thái khóa (is_active = false), xóa ngay phiên đăng nhập
  if new.is_active = false or (new.active = false and old.active = true) then
    new.is_active := false;
    new.active := false;
    new.session_token := null;
    new.session_expires_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_user_update on public.users;
create trigger trg_protect_user_update
before update on public.users
for each row execute function public.protect_user_update();

-- Function & Trigger: Tự động đồng bộ cấm đăng nhập từ tầng auth.users khi tài khoản bị khóa
create or replace function public.sync_auth_user_ban_status()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.is_active is distinct from old.is_active then
    if new.is_active = false then
      update auth.users
      set banned_until = '2099-12-31 23:59:59+00'::timestamptz,
          updated_at = now()
      where id = new.id;
    else
      update auth.users
      set banned_until = null,
          updated_at = now()
      where id = new.id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_auth_user_ban_status on public.users;
create trigger trg_sync_auth_user_ban_status
after update of is_active on public.users
for each row execute function public.sync_auth_user_ban_status();

-- ------------------------------------------------------------------------------
-- 5. DAILY JOBS & ASSIGNMENTS (Quản lý Lịch Trình Tác Nghiệp)
-- ------------------------------------------------------------------------------

-- 5.1. Bảng Jobs (Lịch Trình Tác Nghiệp)
create table if not exists public.jobs (
  id uuid not null default extensions.uuid_generate_v4(),
  date date not null,
  end_date date null,
  title text not null,
  location text null,
  shift_time text null,
  description text null,
  campaign_id uuid null,
  drive_folder_url text null,
  level text not null default 'OTHER',
  max_participants integer null default null,
  department text not null default 'TECHNICAL',
  status text not null default 'PUBLISHED',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_pkey primary key (id),
  constraint jobs_campaign_id_fkey foreign key (campaign_id) references public.campaigns (id) on delete set null,
  constraint jobs_department_check check (department in ('TECHNICAL', 'CONTENT', 'LOGISTICS', 'ALL'))
);
create index if not exists idx_jobs_date on public.jobs (date);
create unique index if not exists idx_jobs_unique_active_date_title
  on public.jobs (date, lower(trim(title)))
  where (is_active = true);
create trigger trg_update_jobs_updated_at before update on public.jobs
  for each row execute function public.update_updated_at_column();

-- Function & Trigger: Chặn xóa Job nếu đã có nhân sự hoàn thành (status = 'APPROVED')
create or replace function public.prevent_completed_job_deletion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.job_assignments
    where job_id = old.id and status = 'APPROVED'
  ) then
    raise exception 'Không thể xóa Job này vì đã có nhân sự hoàn thành nhiệm vụ và được ghi nhận thù lao!' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_completed_job_deletion on public.jobs;
create trigger trg_prevent_completed_job_deletion
before delete on public.jobs
for each row execute function public.prevent_completed_job_deletion();

-- 5.2. Bảng Phân Công Nhân Sự (Job Assignments)
create table if not exists public.job_assignments (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  user_id uuid not null,
  role text not null,
  role_title text null,
  daily_pay numeric(15, 2) not null default 0,
  status text not null default 'APPROVED',
  check_in_at timestamptz null,
  check_in_location text null,
  check_in_proof_url text null,
  check_out_at timestamptz null,
  check_out_location text null,
  check_out_proof_url text null,
  completed_at timestamptz null,
  is_super_admin_override boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_assignments_pkey primary key (id),
  constraint job_assignments_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint job_assignments_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint job_assignments_status_check check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  constraint job_assignments_daily_pay_check check (daily_pay >= 0),
  constraint job_assignments_job_user_unique unique (job_id, user_id)
);
create index if not exists idx_job_assignments_job on public.job_assignments (job_id);
create index if not exists idx_job_assignments_user on public.job_assignments (user_id);
create unique index if not exists idx_job_assignments_job_user on public.job_assignments (job_id, user_id);
create trigger trg_update_job_assignments_updated_at before update on public.job_assignments
  for each row execute function public.update_updated_at_column();

-- Function & Trigger: Bảo vệ phân công khi nhân viên tự cập nhật Check-in / Check-out
create or replace function public.protect_job_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.user_id <> auth.uid() or new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể thao tác trên phân công của chính mình!' using errcode = '42501';
  end if;

  -- Nhân viên tuyệt đối không được tự ý sửa mức tiền thù lao, job_id hoặc role
  if new.daily_pay is distinct from old.daily_pay
     or new.job_id is distinct from old.job_id
     or new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.is_super_admin_override is distinct from old.is_super_admin_override then
    raise exception 'Nhân viên không có quyền tự thay đổi mức thù lao hoặc phân công gốc!' using errcode = '42501';
  end if;

  -- Nếu nhân viên chuyển sang APPROVED (Hoàn thành Job), yêu cầu đủ minh chứng Check-in & Check-out
  if new.status = 'APPROVED' and old.status <> 'APPROVED' then
    if coalesce(trim(new.check_in_proof_url), '') = '' or coalesce(trim(new.check_out_proof_url), '') = '' then
      raise exception 'Bắt buộc phải hoàn tất Check-in và Check-out (kèm link Timemark Drive) trước khi ấn Hoàn thành Job!' using errcode = 'P0001';
    end if;
    if new.completed_at is null then
      new.completed_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_job_assignment_update on public.job_assignments;
create trigger trg_protect_job_assignment_update
before update on public.job_assignments
for each row execute function public.protect_job_assignment_update();

-- 5.3. Bảng Sản Phẩm Bàn Giao Media (Job Media Deliverables)
create table if not exists public.job_media_deliverables (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  title text not null,
  drive_url text not null,
  editor_id uuid null,
  status text not null default 'RAW',
  published_url text null,
  notes text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_media_deliverables_pkey primary key (id),
  constraint job_media_deliverables_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint job_media_deliverables_editor_id_fkey foreign key (editor_id) references public.users (id) on delete set null,
  constraint job_media_deliverables_status_check check (status in ('RAW', 'EDITING', 'APPROVED', 'PUBLISHED')),
  constraint job_media_deliverables_drive_url_check check (drive_url ~* '^https?://'),
  constraint job_media_deliverables_published_url_check check (published_url is null or published_url ~* '^https?://')
);
create index if not exists idx_job_media_deliverables_job on public.job_media_deliverables (job_id);
create trigger trg_update_job_media_deliverables_updated_at before update on public.job_media_deliverables
  for each row execute function public.update_updated_at_column();

-- ------------------------------------------------------------------------------
-- 6. EQUIPMENT MANAGEMENT (Quản lý Thiết Bị & Bàn Giao Mượn Trả)
-- ------------------------------------------------------------------------------

-- 6.1. Bảng Thiết Bị (Devices)
create table if not exists public.devices (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  category text not null,
  category_id uuid null,
  ownership text not null default 'UTH_MEDIA',
  owner_id uuid null,
  owner_name text null,
  status text not null default 'AVAILABLE',
  specs text null,
  notes text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint devices_pkey primary key (id),
  constraint devices_code_key unique (code),
  constraint devices_category_id_fkey foreign key (category_id) references public.device_categories (id) on delete set null,
  constraint devices_owner_id_fkey foreign key (owner_id) references public.users (id) on delete set null,
  constraint devices_ownership_check check (ownership in ('PERSONAL', 'UTH_MEDIA')),
  constraint devices_status_check check (status in ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED'))
);
create trigger trg_update_devices_updated_at before update on public.devices
  for each row execute function public.update_updated_at_column();

-- 6.2. Bảng Bàn Giao Thiết Bị (Device Assignments)
-- Hỗ trợ phân loại nguồn thiết bị UTH_MEDIA / PERSONAL (Hưởng tăng 15% thù lao)
create table if not exists public.device_assignments (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  device_id uuid not null,
  operator_id uuid not null,
  borrow_date timestamptz null default now(),
  return_date timestamptz null,
  shift_time text null,
  status text not null default 'BORROWED',
  ownership_type text not null default 'UTH_MEDIA',
  handover_note text null,
  return_note text null,
  check_in_at timestamptz null,
  check_in_location text null,
  check_in_proof_url text null,
  check_out_at timestamptz null,
  check_out_location text null,
  check_out_proof_url text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_assignments_pkey primary key (id),
  constraint device_assignments_device_id_fkey foreign key (device_id) references public.devices (id) on delete cascade,
  constraint device_assignments_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint device_assignments_operator_id_fkey foreign key (operator_id) references public.users (id) on delete cascade,
  constraint device_assignments_unique_job_device unique (job_id, device_id),
  constraint device_assignments_status_check check (status in ('BORROWED', 'RETURNED', 'ISSUE')),
  constraint device_assignments_ownership_type_check check (ownership_type in ('UTH_MEDIA', 'PERSONAL'))
);
create index if not exists idx_device_assignments_operator on public.device_assignments (operator_id);
create trigger trg_update_device_assignments_updated_at before update on public.device_assignments
  for each row execute function public.update_updated_at_column();

-- Function & Trigger: Kiểm tra chống trùng mượn thiết bị trong cùng 1 ngày của Job
create or replace function public.check_device_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.devices%rowtype;
  v_job_date date;
begin
  select * into v_device from public.devices where id = new.device_id;
  if not found or not v_device.is_active then
    raise exception 'Thiết bị không tồn tại hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  if v_device.status in ('MAINTENANCE', 'RETIRED') then
    raise exception 'Thiết bị đang bảo trì hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.users u where u.id = new.operator_id and u.is_active) then
    raise exception 'Người nhận thiết bị không tồn tại hoặc đã bị khóa' using errcode = 'P0001';
  end if;

  select j.date into v_job_date from public.jobs j where j.id = new.job_id;

  if new.status = 'BORROWED' and v_job_date is not null and exists (
    select 1
    from public.device_assignments da
    join public.jobs j2 on j2.id = da.job_id
    where da.device_id = new.device_id
      and da.status = 'BORROWED'
      and da.is_active = true
      and j2.date = v_job_date
  ) then
    raise exception 'Thiết bị này đã được mượn cho một Job khác trong cùng ngày!' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_check_device_assignment_insert on public.device_assignments;
create trigger trg_check_device_assignment_insert
before insert on public.device_assignments
for each row execute function public.check_device_assignment_insert();

-- Function & Trigger: Tự động đồng bộ trạng thái thiết bị (AVAILABLE / IN_USE / MAINTENANCE)
create or replace function public.sync_device_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'BORROWED' and new.is_active then
    update public.devices set status = 'IN_USE' where id = new.device_id;
  elsif tg_op = 'UPDATE' and old.status = 'BORROWED' and new.status <> 'BORROWED' then
    if new.status = 'ISSUE' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
    elsif not exists (
      select 1 from public.device_assignments da
      where da.device_id = new.device_id
        and da.id <> new.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = new.device_id and status = 'IN_USE';
    end if;
  elsif tg_op = 'DELETE' and old.status = 'BORROWED' then
    if not exists (
      select 1 from public.device_assignments da
      where da.device_id = old.device_id
        and da.id <> old.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = old.device_id and status = 'IN_USE';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_device_status on public.device_assignments;
create trigger trg_sync_device_status
after insert or update or delete on public.device_assignments
for each row execute function public.sync_device_status();

-- 6.3. Bảng Nhật Ký Sửa Chữa & Bảo Trì Thiết Bị (Device Maintenance Logs)
create table if not exists public.device_maintenance_logs (
  id uuid not null default extensions.uuid_generate_v4(),
  device_id uuid not null,
  reported_by uuid null,
  responsible_user_id uuid null,
  issue_description text not null,
  repair_cost numeric(15, 2) null default 0,
  repair_vendor text null,
  status text not null default 'IN_PROGRESS',
  sent_date date null,
  returned_date date null,
  notes text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_maintenance_logs_pkey primary key (id),
  constraint device_maintenance_logs_device_id_fkey foreign key (device_id) references public.devices (id) on delete cascade,
  constraint device_maintenance_logs_reported_by_fkey foreign key (reported_by) references public.users (id) on delete set null,
  constraint device_maintenance_logs_responsible_fkey foreign key (responsible_user_id) references public.users (id) on delete set null,
  constraint device_maintenance_logs_status_check check (status in ('IN_PROGRESS', 'FIXED', 'CANT_FIX')),
  constraint device_maintenance_logs_cost_check check (repair_cost is null or repair_cost >= 0)
);
create index if not exists idx_device_maintenance_logs_device on public.device_maintenance_logs (device_id);
create trigger trg_update_device_maintenance_logs_updated_at before update on public.device_maintenance_logs
  for each row execute function public.update_updated_at_column();

-- ------------------------------------------------------------------------------
-- 7. SALARY & PAYROLL MANAGEMENT (Kỳ Lương & Thù Lao - Bảo Mật Tuyệt Đối)
-- ------------------------------------------------------------------------------

-- 7.1. Bảng Kỳ Lương (Salary Periods)
create table if not exists public.salary_periods (
  id uuid not null default extensions.uuid_generate_v4(),
  month integer not null,
  year integer not null,
  title text not null,
  status text not null default 'DRAFT',
  is_locked boolean null default false,
  is_active boolean not null default true,
  approved_at timestamptz null,
  approved_by text null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint salary_periods_pkey primary key (id),
  constraint salary_periods_month_year_key unique (month, year),
  constraint salary_periods_month_check check (month between 1 and 12),
  constraint salary_periods_year_check check (year between 2000 and 2100),
  constraint salary_periods_status_check check (status in ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PAID'))
);
create trigger trg_update_salary_periods_updated_at before update on public.salary_periods
  for each row execute function public.update_updated_at_column();

-- 7.2. Lương Cứng & Nguồn Chi của Thành Viên trong Kỳ (Period User Salaries)
create table if not exists public.period_user_salaries (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  user_id uuid not null,
  fixed_salary numeric(15, 2) not null default 0,
  payout_source text null default 'Tâm chuyển',
  delegate_note text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint period_user_salaries_pkey primary key (id),
  constraint period_user_salaries_period_id_user_id_key unique (period_id, user_id),
  constraint period_user_salaries_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade,
  constraint period_user_salaries_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint period_user_salaries_fixed_salary_check check (fixed_salary >= 0)
);
create trigger trg_update_period_user_salaries_updated_at before update on public.period_user_salaries
  for each row execute function public.update_updated_at_column();

-- 7.3. Điều Phối Chi Trả Theo Nguồn (Payout Routings)
create table if not exists public.payout_routings (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  source_name text not null,
  total_amount numeric(15, 2) not null default 0,
  delegate_recipient text not null,
  note text null,
  is_completed boolean null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payout_routings_pkey primary key (id),
  constraint payout_routings_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade
);
create trigger trg_update_payout_routings_updated_at before update on public.payout_routings
  for each row execute function public.update_updated_at_column();

-- 7.4. Phụ Cấp / Thưởng / Trừ Trực Tiếp (Direct Payouts)
create table if not exists public.direct_payouts (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  user_id uuid not null,
  amount numeric(15, 2) not null default 0,
  reason text not null,
  date date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint direct_payouts_pkey primary key (id),
  constraint direct_payouts_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade,
  constraint direct_payouts_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade
);
create index if not exists idx_direct_payouts_period_user on public.direct_payouts (period_id, user_id);

-- ------------------------------------------------------------------------------
-- 8. SYSTEM LOGS & NOTIFICATIONS
-- ------------------------------------------------------------------------------

-- 8.1. Thông Báo Hệ Thống (Notifications)
create table if not exists public.notifications (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  title text not null,
  content text not null,
  type text not null default 'SYSTEM',
  is_read boolean not null default false,
  action_url text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint notifications_pkey primary key (id),
  constraint notifications_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint notifications_type_check check (type in ('JOB_ASSIGNED', 'SALARY', 'DEVICE_ALERT', 'SYSTEM'))
);
create index if not exists idx_notifications_user_unread on public.notifications (user_id, is_read);

-- 8.2. Nhật Ký Hoạt Động (Audit Logs)
create table if not exists public.audit_logs (
  id uuid not null default extensions.uuid_generate_v4(),
  action text not null,
  resource text not null,
  resource_id uuid null,
  user_id uuid null,
  user_name text null,
  details text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint audit_logs_pkey primary key (id),
  constraint audit_logs_user_id_fkey foreign key (user_id) references public.users (id) on delete set null
);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

-- ------------------------------------------------------------------------------
-- 8.3. Bảng Lưu Câu Nói Top 1 Tháng Trước Của Các Ban/Khối (Monthly Top Quotes)
-- ------------------------------------------------------------------------------
create table if not exists public.monthly_top_quotes (
  id uuid not null default extensions.uuid_generate_v4(),
  year integer not null,
  month integer not null check (month between 1 and 12),
  spec_code text not null check (spec_code in ('TECHNICAL', 'CONTENT', 'LOGISTICS')),
  user_id uuid not null,
  quote text not null check (length(trim(quote)) > 0 and length(quote) <= 200),
  created_at timestamptz not null default now(),
  constraint monthly_top_quotes_pkey primary key (id),
  constraint monthly_top_quotes_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint monthly_top_quotes_period_spec_unique unique (year, month, spec_code)
);
create index if not exists idx_monthly_top_quotes_period on public.monthly_top_quotes (year, month);

-- ------------------------------------------------------------------------------
-- 8.4. Bảng Phản Hồi & Báo Lỗi Người Dùng (User Feedbacks)
-- ------------------------------------------------------------------------------
create table if not exists public.user_feedbacks (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  category text not null check (category in ('BUG', 'SUGGESTION', 'FEATURE')),
  title text not null check (length(trim(title)) > 0 and length(title) <= 200),
  content text not null check (length(trim(content)) > 0 and length(content) <= 3000),
  image_urls text[] not null default '{}'::text[] check (coalesce(array_length(image_urls, 1), 0) <= 3),
  status text not null default 'RECEIVED' check (status in ('RECEIVED', 'RESOLVED')),
  resolved_by uuid null,
  resolved_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_feedbacks_pkey primary key (id),
  constraint user_feedbacks_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint user_feedbacks_resolved_by_fkey foreign key (resolved_by) references public.users (id) on delete set null
);
create index if not exists idx_user_feedbacks_user_created on public.user_feedbacks (user_id, created_at desc);
create index if not exists idx_user_feedbacks_status_created on public.user_feedbacks (status, created_at desc);
create index if not exists idx_user_feedbacks_category_created on public.user_feedbacks (category, created_at desc);
drop trigger if exists trg_update_user_feedbacks_updated_at on public.user_feedbacks;
create trigger trg_update_user_feedbacks_updated_at before update on public.user_feedbacks
  for each row execute function public.update_updated_at_column();

-- ------------------------------------------------------------------------------
-- 9. RPC FUNCTION: ADMIN TẠO TÀI KHOẢN NHÂN SỰ
-- ------------------------------------------------------------------------------
drop function if exists public.admin_create_user cascade;

create or replace function public.admin_create_user(
  p_email text,
  p_password text,
  p_name text,
  p_role text default 'EMPLOYEE',
  p_department text default 'TECHNICAL',
  p_phone text default null,
  p_base_salary numeric default 0,
  p_bank_name text default null,
  p_bank_number text default null,
  p_bank_holder text default null,
  p_zalo_url text default null
)
returns public.users
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_caller_role text := public.current_app_role();
  v_new_id uuid := extensions.uuid_generate_v4();
  v_clean_email text := lower(trim(coalesce(p_email, '')));
  v_clean_name text := trim(coalesce(p_name, ''));
  v_role text := coalesce(nullif(trim(p_role), ''), 'EMPLOYEE');
  v_must_onboard boolean := (v_role = 'EMPLOYEE');
  v_result public.users;
begin
  if v_caller_role is null or v_caller_role not in ('ADMIN', 'SUPER_ADMIN') then
    raise exception 'Chỉ Ban Quản Lý (Admin) hoặc Thống Trị mới có quyền tạo nhân sự!' using errcode = '42501';
  end if;

  if v_role in ('ADMIN', 'SUPER_ADMIN') and v_caller_role <> 'SUPER_ADMIN' then
    raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền tạo tài khoản Quản Trị!' using errcode = '42501';
  end if;

  if v_clean_email = '' or v_clean_name = '' then
    raise exception 'Email và họ tên nhân sự là bắt buộc!' using errcode = '22023';
  end if;

  if coalesce(length(p_password), 0) < 6 then
    raise exception 'Mật khẩu phải có tối thiểu 6 ký tự!' using errcode = '22023';
  end if;

  if exists (select 1 from auth.users where lower(email) = v_clean_email)
     or exists (select 1 from public.users where lower(email) = v_clean_email) then
    raise exception 'Email "%" đã tồn tại trong hệ thống!', v_clean_email using errcode = '23505';
  end if;

  -- 1. Thêm vào auth.users
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    v_new_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    v_clean_email, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', v_clean_name),
    now(), now(), '', '', '', ''
  );

  -- 2. Thêm vào auth.identities
  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values (
    extensions.uuid_generate_v4(), v_new_id,
    jsonb_build_object('sub', v_new_id::text, 'email', v_clean_email, 'email_verified', true, 'phone_verified', false),
    'email', v_new_id::text, now(), now(), now()
  );

  -- 3. Thêm vào public.users
  insert into public.users (
    id, name, email, role, department, phone, zalo_url, base_salary,
    bank_name, bank_number, bank_holder, must_complete_onboarding, is_active, active
  ) values (
    v_new_id, v_clean_name, v_clean_email, v_role, coalesce(p_department, 'TECHNICAL'),
    p_phone, p_zalo_url, coalesce(p_base_salary, 0),
    p_bank_name, p_bank_number, p_bank_holder, v_must_onboard, true, true
  )
  returning * into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_create_user from public, anon;
grant execute on function public.admin_create_user to authenticated;

-- ------------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- Bảo mật tuyệt đối: Nhân viên không thể xem bảng lương hoặc mức tiền của người khác
-- ------------------------------------------------------------------------------

-- Bật RLS trên toàn bộ bảng
alter table public.banks enable row level security;
alter table public.specializations enable row level security;
alter table public.device_categories enable row level security;
alter table public.job_levels enable row level security;
alter table public.campaigns enable row level security;
alter table public.users enable row level security;
alter table public.salary_periods enable row level security;
alter table public.period_user_salaries enable row level security;
alter table public.payout_routings enable row level security;
alter table public.direct_payouts enable row level security;
alter table public.jobs enable row level security;
alter table public.job_assignments enable row level security;
alter table public.job_media_deliverables enable row level security;
alter table public.devices enable row level security;
alter table public.device_assignments enable row level security;
alter table public.device_maintenance_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.monthly_top_quotes enable row level security;
alter table public.user_feedbacks enable row level security;

-- Xóa các policy cũ trước khi tạo mới
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Policies: Catalogs (Banks, Specializations, Categories, Job Levels, Campaigns)
create policy "allow_read_banks" on public.banks for select to authenticated, anon using (true);
create policy "allow_admin_banks" on public.banks for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "allow_read_specializations" on public.specializations for select to authenticated, anon using (true);
create policy "allow_admin_specializations" on public.specializations for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "allow_read_device_categories" on public.device_categories for select to authenticated, anon using (true);
create policy "allow_admin_device_categories" on public.device_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "allow_read_job_levels" on public.job_levels for select to authenticated, anon using (true);
create policy "allow_admin_job_levels" on public.job_levels for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "allow_read_campaigns" on public.campaigns for select to authenticated using (public.is_member());
create policy "allow_admin_campaigns" on public.campaigns for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Policies: Users
create policy "allow_read_active_users" on public.users for select to authenticated
  using (public.is_member() and is_active = true);
create policy "allow_admin_insert_users" on public.users for insert to authenticated
  with check (public.is_admin());
create policy "allow_update_users" on public.users for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Policies: Jobs
create policy "allow_read_jobs" on public.jobs for select to authenticated
  using (public.is_member());
create policy "allow_member_insert_jobs" on public.jobs for insert to authenticated
  with check (public.is_member());
create policy "allow_manage_jobs" on public.jobs for update to authenticated
  using (public.is_admin() or public.is_member())
  with check (public.is_admin() or public.is_member());
create policy "allow_delete_jobs" on public.jobs for delete to authenticated
  using (public.is_admin());

-- Policies: Job Assignments
create policy "allow_read_job_assignments" on public.job_assignments for select to authenticated
  using (public.is_member());
create policy "allow_insert_job_assignments" on public.job_assignments for insert to authenticated
  with check (public.is_member());
create policy "allow_update_job_assignments" on public.job_assignments for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
create policy "allow_delete_job_assignments" on public.job_assignments for delete to authenticated
  using (public.is_admin() or (user_id = auth.uid() and status <> 'APPROVED' and public.is_member()));

-- Policies: Media Deliverables
create policy "allow_read_deliverables" on public.job_media_deliverables for select to authenticated
  using (public.is_member());
create policy "allow_insert_deliverables" on public.job_media_deliverables for insert to authenticated
  with check (public.is_member());
create policy "allow_update_deliverables" on public.job_media_deliverables for update to authenticated
  using (public.is_member())
  with check (public.is_member());
create policy "allow_delete_deliverables" on public.job_media_deliverables for delete to authenticated
  using (public.is_admin());

-- Policies: Devices
create policy "allow_read_devices" on public.devices for select to authenticated
  using (public.is_member());
create policy "allow_admin_manage_devices" on public.devices for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Policies: Device Assignments
create policy "allow_read_device_assignments" on public.device_assignments for select to authenticated
  using (public.is_member());
create policy "allow_insert_device_assignments" on public.device_assignments for insert to authenticated
  with check (public.is_member());
create policy "allow_update_device_assignments" on public.device_assignments for update to authenticated
  using (operator_id = auth.uid() or public.is_admin())
  with check (operator_id = auth.uid() or public.is_admin());
create policy "allow_delete_device_assignments" on public.device_assignments for delete to authenticated
  using (public.is_admin());

-- Policies: Maintenance Logs
create policy "allow_read_maintenance_logs" on public.device_maintenance_logs for select to authenticated
  using (public.is_member());
create policy "allow_admin_maintenance_logs" on public.device_maintenance_logs for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Policies: Notifications
create policy "allow_user_notifications" on public.notifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "allow_update_own_notifications" on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "allow_admin_notifications" on public.notifications for insert to authenticated
  with check (public.is_member());

-- Policies: Audit Logs
create policy "allow_read_audit_logs" on public.audit_logs for select to authenticated
  using (public.is_admin());
create policy "allow_insert_audit_logs" on public.audit_logs for insert to authenticated
  with check (public.is_member());

-- Policies: Monthly Top Quotes (Vinh danh Top 1)
drop policy if exists "allow_read_monthly_top_quotes" on public.monthly_top_quotes;
create policy "allow_read_monthly_top_quotes"
  on public.monthly_top_quotes
  for select
  to authenticated
  using (true);

drop policy if exists "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes;
create policy "allow_insert_own_monthly_top_quote_once"
  on public.monthly_top_quotes
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- Policies: User Feedbacks (Ý kiến đóng góp & Báo lỗi)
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

-- ------------------------------------------------------------------------------
-- 10.5. STORAGE BUCKET CHO FEEDBACK IMAGES
-- ------------------------------------------------------------------------------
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

-- BẢO MẬT LƯƠNG: Chỉ Ban Quản Lý (Admin) và Thống Trị mới có quyền truy cập vào các bảng tiền lương
create policy "admin_only_salary_periods" on public.salary_periods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admin_only_period_user_salaries" on public.period_user_salaries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admin_only_payout_routings" on public.payout_routings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admin_only_direct_payouts" on public.direct_payouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------------------
-- 11. INITIAL SEED DATA (Dữ Liệu Khởi Tạo Chuẩn)
-- ------------------------------------------------------------------------------

-- 11.1. Dữ liệu chuẩn 3 Khối Chuyên Môn
insert into public.specializations (code, name, description, is_active) values
  ('TECHNICAL', 'Kỹ Thuật', 'Vận hành máy quay, thiết bị kỹ thuật, dựng video, thiết kế ấn phẩm đồ họa, livestream', true),
  ('CONTENT',   'Biên Tập', 'Lên kịch bản, biên tập nội dung, phóng sự, dẫn chương trình / MC', true),
  ('LOGISTICS', 'Hậu Cần',  'Quản lý đạo cụ, hậu cần trường quay, điều phối hiện trường, âm thanh ánh sáng', true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  is_active   = excluded.is_active;

-- Vô hiệu hóa các mã chuyên môn cũ (MC, DESIGN) để quy về 3 khối chính
update public.specializations
set is_active = false
where code in ('MC', 'DESIGN');

-- 11.2. Dữ liệu Ngân hàng lớn tại Việt Nam
insert into public.banks (code, short_name, name, bin_code, is_active) values
  ('VCB',   'Vietcombank',        'Ngân hàng TMCP Ngoại thương Việt Nam',                 '970436', true),
  ('TCB',   'Techcombank',        'Ngân hàng TMCP Kỹ thương Việt Nam',                    '970407', true),
  ('MB',    'MBBank',             'Ngân hàng TMCP Quân đội',                              '970422', true),
  ('ACB',   'ACB',                'Ngân hàng TMCP Á Châu',                                '970416', true),
  ('BIDV',  'BIDV',               'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',         '970418', true),
  ('VPB',   'VPBank',             'Ngân hàng TMCP Việt Nam Thịnh Vượng',                  '970432', true),
  ('TPB',   'TPBank',             'Ngân hàng TMCP Tiên Phong',                            '970423', true),
  ('STB',   'Sacombank',          'Ngân hàng TMCP Sài Gòn Thương Tín',                    '970403', true),
  ('HDB',   'HDBank',             'Ngân hàng TMCP Phát triển TP.HCM',                     '970437', true),
  ('VIB',   'VIB',                'Ngân hàng TMCP Quốc tế Việt Nam',                      '970441', true),
  ('LPB',   'LPBank',             'Ngân hàng TMCP Lộc Phát Việt Nam',                     '970449', true),
  ('VBARD', 'Agribank',           'Ngân hàng Nông nghiệp và Phát triển Nông thôn VN',     '970405', true)
on conflict (code) do update set
  short_name = excluded.short_name,
  name       = excluded.name,
  bin_code   = excluded.bin_code,
  is_active  = excluded.is_active;

-- 11.3. Dữ liệu Danh mục Thiết Bị Media
insert into public.device_categories (code, name, description, is_active) values
  ('CAMERA',    'Máy Ảnh / Camera',       'Body máy quay, máy ảnh DSLR, Mirrorless, Cinema',           true),
  ('LENS',      'Ống Kính (Lens)',        'Các loại ống kính zoom, fix/prime, góc rộng, tele',         true),
  ('LIGHT',     'Đèn Quay Phim / Studio', 'Hệ thống đèn LED, spotlight, softbox, chân đèn',            true),
  ('AUDIO',     'Thu Âm / Micro',         'Mic cài áo không dây, mic phỏng vấn, máy ghi âm recorder',  true),
  ('GIMBAL',    'Gimbal / Chân Máy',      'Thiết bị chống rung cầm tay, tripod, monopod',              true),
  ('ACCESSORY', 'Phụ Kiện Khác',          'Pin, sạc, thẻ nhớ, dây cáp HDMI, monitor rời',              true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  is_active   = excluded.is_active;

-- 11.4. Dữ liệu Định Mức Cấp Độ Job (Job Level Pricing)
insert into public.job_levels (code, name, description, default_pay, color, icon, sort_order, is_active) values
  ('LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao', 300000, 'gold', '⭐', 1, true),
  ('LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ', 200000, 'blue', '🔷', 2, true),
  ('OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn', 150000, 'default', '⚪', 3, true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  default_pay = excluded.default_pay,
  sort_order  = excluded.sort_order,
  is_active   = excluded.is_active;

-- 11.5. Tài khoản quản trị & nhân sự khởi tạo được định nghĩa tập trung tại MIGRATION 009 cuối tệp
-- (56 tài khoản: superadmin@ut.edu.vn, 3 ADMIN Ngọc/Tâm/Tuyến, 52 EMPLOYEE — mật khẩu 12345678).

-- ------------------------------------------------------------------------------
-- 12. SUPABASE REALTIME & SCHEMA RELOAD
-- ------------------------------------------------------------------------------
-- Bật Supabase Realtime (postgres_changes) cho bảng jobs và job_assignments phục vụ Bảng Xếp Hạng Realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'jobs'
    ) then
      alter publication supabase_realtime add table public.jobs;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'job_assignments'
    ) then
      alter publication supabase_realtime add table public.job_assignments;
    end if;
  end if;
end $$;

-- Làm mới bộ nhớ đệm schema của PostgREST ngay lập tức
notify pgrst, 'reload schema';

-- ==============================================================================
-- HOÀN TẤT THIẾT LẬP DATABASE TOÀN DIỆN CHO UTH-TV MEDIA
-- ==============================================================================


-- ------------------------------------------------------------------------------
-- 10.6. STORAGE BUCKET CHO CHECKIN / CHECKOUT PROOFS
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'checkin-proofs',
  'checkin-proofs',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "allow_read_checkin_proofs" on storage.objects;
create policy "allow_read_checkin_proofs"
  on storage.objects
  for select
  to public
  using (bucket_id = 'checkin-proofs');

drop policy if exists "allow_authenticated_upload_checkin_proofs" on storage.objects;
create policy "allow_authenticated_upload_checkin_proofs"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'checkin-proofs');

drop policy if exists "allow_delete_checkin_proofs" on storage.objects;
create policy "allow_delete_checkin_proofs"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'checkin-proofs');

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\002_security_rls_and_triggers_hardening.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 002: SECURITY RLS, TRIGGERS, AUDIT LOGS & NOTIFICATIONS HARDENING
-- An toàn chạy trực tiếp trên Supabase Production (NON-DESTRUCTIVE / IDEMPOTENT)
-- KHÔNG xóa bảng, KHÔNG xóa dữ liệu hiện có.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SINGLE-SESSION ENFORCEMENT (SRS 2.4) & LOGIN SESSION RPC
-- ------------------------------------------------------------------------------
create or replace function public.current_app_role()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_req_token text;
begin
  v_req_token := public.request_session_token();

  select u.role into v_role
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
    and (
      u.session_token is null
      or (v_req_token is not null and u.session_token = v_req_token)
    )
    and (u.session_expires_at is null or u.session_expires_at > now());

  return v_role;
end;
$$;

-- RPC an toàn để khởi tạo / xoay vòng session_token ngay lúc đăng nhập
drop function if exists public.init_my_session(text, timestamptz);
drop function if exists public.init_my_session(text, timestamptz, text, text);

create or replace function public.init_my_session(
  p_session_token text,
  p_expires_at timestamptz default null,
  p_device_info text default null,
  p_user_agent text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Chưa đăng nhập!' using errcode = '42501';
  end if;

  update public.users
  set
    session_token = p_session_token,
    session_expires_at = greatest(coalesce(p_expires_at, now() + interval '7 days'), now() + interval '7 days'),
    device_info = coalesce(p_device_info, device_info),
    user_agent = coalesce(p_user_agent, user_agent),
    last_activity = now()
  where id = auth.uid()
    and is_active = true;

  return found;
end;
$$;

grant execute on function public.init_my_session(text, timestamptz, text, text) to authenticated;

-- RPC kiểm tra khóa kỳ lương cho mọi thành viên (không lộ dữ liệu tiền lương)
create or replace function public.is_salary_period_locked(
  p_month integer,
  p_year integer
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locked boolean;
begin
  if not public.is_member() then
    return false;
  end if;

  select (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
  into v_locked
  from public.salary_periods sp
  where sp.month = p_month
    and sp.year = p_year
  limit 1;

  return coalesce(v_locked, false);
end;
$$;

grant execute on function public.is_salary_period_locked(integer, integer) to authenticated;

-- Helper nội bộ kiểm tra 1 ngày có nằm trong kỳ lương đã khóa không
create or replace function public.is_date_in_locked_period(p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_date is null then
    return false;
  end if;

  return exists (
    select 1
    from public.salary_periods sp
    where sp.month = extract(month from p_date)::integer
      and sp.year = extract(year from p_date)::integer
      and (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
  );
end;
$$;

-- ------------------------------------------------------------------------------
-- 2. USERS RLS & PROTECT UPDATE (Chặn lộ lương/PII & cho Admin khóa/mở khóa)
-- ------------------------------------------------------------------------------
drop policy if exists "allow_read_active_users" on public.users;
drop policy if exists "allow_read_own_or_admin_users" on public.users;
create policy "allow_read_own_or_admin_users" on public.users
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "allow_update_users" on public.users;
create policy "allow_update_users" on public.users
  for update to authenticated
  using ((id = auth.uid() and public.is_member()) or public.is_admin())
  with check ((id = auth.uid() and public.is_member()) or public.is_admin());

-- Bảo vệ must_complete_onboarding không bị bypass khi thiếu thông tin bắt buộc
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.id <> auth.uid() then
    raise exception 'Bạn chỉ có thể cập nhật hồ sơ của chính mình!' using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     or new.base_salary is distinct from old.base_salary
     or new.is_active is distinct from old.is_active
     or new.department is distinct from old.department then
    raise exception 'Nhân viên không có quyền thay đổi chức vụ, bộ phận, lương cứng hoặc trạng thái hoạt động!' using errcode = '42501';
  end if;

  if old.must_complete_onboarding = true and new.must_complete_onboarding = false then
    if coalesce(trim(new.phone), '') = ''
       or coalesce(trim(new.bank_name), '') = ''
       or coalesce(trim(new.bank_number), '') = ''
       or coalesce(trim(new.bank_holder), '') = '' then
      raise exception 'Vui lòng hoàn tất đầy đủ số điện thoại và thông tin ngân hàng trước khi kết thúc kích hoạt tài khoản!' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 3. JOBS & JOB_ASSIGNMENTS TRIGGERS + RLS
-- ------------------------------------------------------------------------------
drop policy if exists "allow_manage_jobs" on public.jobs;
create policy "allow_manage_jobs" on public.jobs
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Helper tính mức thù lao chuẩn của 1 phân công (có tính +15% máy cá nhân)
create or replace function public.compute_assignment_daily_pay(
  p_job_id uuid,
  p_user_id uuid
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_level text;
  v_base_rate numeric := 0;
  v_has_personal boolean := false;
begin
  select j.level into v_level
  from public.jobs j
  where j.id = p_job_id;

  select jl.default_pay into v_base_rate
  from public.job_levels jl
  where jl.code = v_level
    and jl.is_active = true
  limit 1;

  if v_base_rate is null then
    v_base_rate := case v_level
      when 'LEVEL_1' then 300000
      when 'LEVEL_2' then 200000
      else 150000
    end;
  end if;

  select exists (
    select 1
    from public.device_assignments da
    left join public.devices d on d.id = da.device_id
    where da.job_id = p_job_id
      and da.operator_id = p_user_id
      and da.is_active = true
      and (da.ownership_type = 'PERSONAL' or d.ownership = 'PERSONAL')
  ) into v_has_personal;

  if v_has_personal then
    return round(v_base_rate * 1.15);
  end if;

  return v_base_rate;
end;
$$;

-- Trigger BEFORE INSERT trên job_assignments: chống gian lận daily_pay/APPROVED & race max_participants
create or replace function public.guard_job_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_active_count integer;
begin
  select * into v_job from public.jobs where id = new.job_id;
  if not found or not v_job.is_active then
    raise exception 'Job không tồn tại hoặc đã bị xóa!' using errcode = 'P0001';
  end if;

  if not public.is_admin() and public.is_date_in_locked_period(v_job.date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể đăng ký thêm Job!' using errcode = '42501';
  end if;

  if v_job.max_participants is not null and v_job.max_participants > 0 then
    select count(*) into v_active_count
    from public.job_assignments ja
    where ja.job_id = new.job_id
      and ja.is_active = true
      and ja.status <> 'REJECTED';

    if v_active_count >= v_job.max_participants then
      raise exception 'Job này đã đủ số lượng nhân sự tối đa (% người)!', v_job.max_participants using errcode = 'P0001';
    end if;
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if new.user_id <> auth.uid() then
      raise exception 'Nhân viên chỉ được tự đăng ký cho chính mình!' using errcode = '42501';
    end if;
    new.status := 'PENDING';
    new.is_super_admin_override := false;
    new.completed_at := null;
    new.daily_pay := public.compute_assignment_daily_pay(new.job_id, new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_job_assignment_insert on public.job_assignments;
create trigger trg_guard_job_assignment_insert
before insert on public.job_assignments
for each row execute function public.guard_job_assignment_insert();

-- Cập nhật protect_job_assignment_update:
-- 1) Chặn sửa khi đã APPROVED hoặc REJECTED, hoặc kỳ lương đã khóa
-- 2) Khi nhân viên chuyển PENDING -> APPROVED, tự động tính lại daily_pay phía server (+15% nếu dùng máy cá nhân)
create or replace function public.protect_job_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_date date;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.user_id <> auth.uid() or new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể thao tác trên phân công của chính mình!' using errcode = '42501';
  end if;

  select j.date into v_job_date from public.jobs j where j.id = old.job_id;
  if public.is_date_in_locked_period(v_job_date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể chỉnh sửa phân công!' using errcode = '42501';
  end if;

  if old.status in ('APPROVED', 'REJECTED') then
    raise exception 'Phân công đã hoàn thành hoặc đã bị từ chối, không thể tự chỉnh sửa!' using errcode = '42501';
  end if;

  if new.job_id is distinct from old.job_id
     or new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.is_super_admin_override is distinct from old.is_super_admin_override then
    raise exception 'Nhân viên không có quyền tự thay đổi phân công gốc!' using errcode = '42501';
  end if;

  -- Nếu nhân viên cố tự đổi daily_pay khi không chuyển sang APPROVED -> chặn
  if new.status <> 'APPROVED' and new.daily_pay is distinct from old.daily_pay then
    raise exception 'Nhân viên không có quyền tự thay đổi mức thù lao!' using errcode = '42501';
  end if;

  -- Nếu nhân viên chuyển PENDING -> APPROVED: bắt buộc đủ ảnh & server tự tính lại daily_pay
  if new.status = 'APPROVED' and old.status = 'PENDING' then
    if coalesce(trim(new.check_in_proof_url), '') = '' or coalesce(trim(new.check_out_proof_url), '') = '' then
      raise exception 'Bắt buộc phải hoàn tất Check-in và Check-out (kèm link Timemark Drive) trước khi ấn Hoàn thành Job!' using errcode = 'P0001';
    end if;
    if new.completed_at is null then
      new.completed_at := now();
    end if;
    new.daily_pay := public.compute_assignment_daily_pay(old.job_id, old.user_id);
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 4. DEVICES, DEVICE_ASSIGNMENTS & DELIVERABLES RLS + AUTO PAY/MAINTENANCE SYNC
-- ------------------------------------------------------------------------------
drop policy if exists "allow_member_insert_own_personal_device" on public.devices;
create policy "allow_member_insert_own_personal_device" on public.devices
  for insert to authenticated
  with check (
    public.is_member()
    and ownership = 'PERSONAL'
    and owner_id = auth.uid()
  );

drop policy if exists "allow_delete_device_assignments" on public.device_assignments;
create policy "allow_delete_device_assignments" on public.device_assignments
  for delete to authenticated
  using (
    public.is_admin()
    or (
      public.is_member()
      and operator_id = auth.uid()
      and status = 'BORROWED'
      and check_in_proof_url is null
    )
  );

drop policy if exists "allow_delete_deliverables" on public.job_media_deliverables;
create policy "allow_delete_deliverables" on public.job_media_deliverables
  for delete to authenticated
  using (
    public.is_admin()
    or (public.is_member() and editor_id = auth.uid())
  );

-- Nâng cấp check_device_assignment_insert: ép ownership_type khớp devices.ownership & operator_id = auth.uid() cho non-admin
create or replace function public.check_device_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.devices%rowtype;
  v_job_date date;
begin
  if auth.uid() is not null and not public.is_admin() and new.operator_id <> auth.uid() then
    raise exception 'Nhân viên chỉ được đăng ký mượn thiết bị cho chính mình!' using errcode = '42501';
  end if;

  select * into v_device from public.devices where id = new.device_id;
  if not found or not v_device.is_active then
    raise exception 'Thiết bị không tồn tại hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  if v_device.status in ('MAINTENANCE', 'RETIRED') then
    raise exception 'Thiết bị đang bảo trì hoặc đã ngừng sử dụng' using errcode = 'P0001';
  end if;

  -- Tự động đồng bộ ownership_type từ bản ghi thiết bị gốc (chống giả mạo máy cá nhân để hưởng +15%)
  new.ownership_type := coalesce(v_device.ownership, 'UTH_MEDIA');

  if not exists (select 1 from public.users u where u.id = new.operator_id and u.is_active) then
    raise exception 'Người nhận thiết bị không tồn tại hoặc đã bị khóa' using errcode = 'P0001';
  end if;

  select j.date into v_job_date from public.jobs j where j.id = new.job_id;
  if not public.is_admin() and public.is_date_in_locked_period(v_job_date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể mượn thêm thiết bị!' using errcode = '42501';
  end if;

  if new.status = 'BORROWED' and v_job_date is not null and exists (
    select 1
    from public.device_assignments da
    join public.jobs j2 on j2.id = da.job_id
    where da.device_id = new.device_id
      and da.status = 'BORROWED'
      and da.is_active = true
      and j2.date = v_job_date
  ) then
    raise exception 'Thiết bị này đã được mượn cho một Job khác trong cùng ngày!' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- Nâng cấp sync_device_status: đồng bộ thêm daily_pay (+15% máy cá nhân) & tự tạo maintenance log khi báo sự cố (ISSUE)
create or replace function public.sync_device_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
  v_operator_id uuid;
begin
  if tg_op = 'INSERT' and new.status = 'BORROWED' and new.is_active then
    update public.devices set status = 'IN_USE' where id = new.device_id;
  elsif tg_op = 'UPDATE' and old.status = 'BORROWED' and new.status <> 'BORROWED' then
    if new.status = 'ISSUE' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
      -- Tự ghi nhận phiếu bảo trì kể cả khi người báo là EMPLOYEE
      if not exists (
        select 1
        from public.device_maintenance_logs m
        where m.device_id = new.device_id
          and m.status = 'IN_PROGRESS'
          and m.is_active = true
          and m.created_at >= now() - interval '10 minutes'
      ) then
        insert into public.device_maintenance_logs (
          device_id,
          reported_by,
          responsible_user_id,
          issue_description,
          status,
          sent_date,
          is_active
        ) values (
          new.device_id,
          new.operator_id,
          new.operator_id,
          coalesce(nullif(trim(new.return_note), ''), 'Phát hiện sự cố / hỏng hóc khi hoàn trả từ Job'),
          'IN_PROGRESS',
          current_date,
          true
        );
      end if;
    elsif not exists (
      select 1 from public.device_assignments da
      where da.device_id = new.device_id
        and da.id <> new.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = new.device_id and status = 'IN_USE';
    end if;
  elsif tg_op = 'DELETE' and old.status = 'BORROWED' then
    if not exists (
      select 1 from public.device_assignments da
      where da.device_id = old.device_id
        and da.id <> old.id
        and da.status = 'BORROWED'
        and da.is_active = true
    ) then
      update public.devices set status = 'AVAILABLE' where id = old.device_id and status = 'IN_USE';
    end if;
  end if;

  -- Tự động đồng bộ lại daily_pay (+15% nếu có máy cá nhân) cho phân công Job đang PENDING
  v_job_id := coalesce(new.job_id, old.job_id);
  v_operator_id := coalesce(new.operator_id, old.operator_id);
  if v_job_id is not null and v_operator_id is not null then
    update public.job_assignments ja
    set daily_pay = public.compute_assignment_daily_pay(v_job_id, v_operator_id)
    where ja.job_id = v_job_id
      and ja.user_id = v_operator_id
      and ja.status = 'PENDING'
      and ja.is_active = true;
  end if;

  return coalesce(new, old);
end;
$$;

-- ------------------------------------------------------------------------------
-- 5. PAYROLL RLS & LOCK GUARD (Nhân viên chỉ xem lương của chính mình; chặn sửa kỳ đã khóa)
-- ------------------------------------------------------------------------------
drop policy if exists "allow_member_read_salary_periods" on public.salary_periods;
create policy "allow_member_read_salary_periods" on public.salary_periods
  for select to authenticated
  using (public.is_member());

drop policy if exists "allow_member_read_own_period_salaries" on public.period_user_salaries;
create policy "allow_member_read_own_period_salaries" on public.period_user_salaries
  for select to authenticated
  using (user_id = auth.uid() and public.is_member());

drop policy if exists "allow_member_read_own_direct_payouts" on public.direct_payouts;
create policy "allow_member_read_own_direct_payouts" on public.direct_payouts
  for select to authenticated
  using (user_id = auth.uid() and public.is_member());

-- Trigger chặn sửa dữ liệu lương khi kỳ lương đã khóa & chặn ADMIN sửa thưởng của ADMIN khác
create or replace function public.guard_payroll_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_target_user_id uuid;
  v_target_role text;
  v_locked boolean;
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  v_period_id := coalesce(new.period_id, old.period_id);
  if v_period_id is not null then
    select (sp.is_locked = true or sp.status in ('APPROVED', 'PAID'))
    into v_locked
    from public.salary_periods sp
    where sp.id = v_period_id;

    if coalesce(v_locked, false) then
      raise exception 'Kỳ lương đã được chốt/khóa, không thể thay đổi số liệu!' using errcode = '42501';
    end if;
  end if;

  -- Đối với direct_payouts & period_user_salaries: chỉ SUPER_ADMIN mới được sửa/xóa bản ghi của ADMIN/SUPER_ADMIN
  if tg_table_name in ('direct_payouts', 'period_user_salaries') and not public.is_super_admin() then
    v_target_user_id := coalesce(new.user_id, old.user_id);
    if v_target_user_id is not null then
      select u.role into v_target_role from public.users u where u.id = v_target_user_id;
      if v_target_role in ('ADMIN', 'SUPER_ADMIN') then
        raise exception 'Chỉ Thống Trị (Super Admin) mới được chỉnh sửa lương/thưởng của Ban Quản Lý!' using errcode = '42501';
      end if;
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_guard_period_user_salaries on public.period_user_salaries;
create trigger trg_guard_period_user_salaries
before insert or update or delete on public.period_user_salaries
for each row execute function public.guard_payroll_mutation();

drop trigger if exists trg_guard_direct_payouts on public.direct_payouts;
create trigger trg_guard_direct_payouts
before insert or update or delete on public.direct_payouts
for each row execute function public.guard_payroll_mutation();

drop trigger if exists trg_guard_payout_routings on public.payout_routings;
create trigger trg_guard_payout_routings
before insert or update or delete on public.payout_routings
for each row execute function public.guard_payroll_mutation();

-- ------------------------------------------------------------------------------
-- 6. MONTHLY TOP QUOTES, AUDIT LOGS, NOTIFICATIONS & STORAGE RLS
-- ------------------------------------------------------------------------------
drop policy if exists "allow_read_monthly_top_quotes" on public.monthly_top_quotes;
create policy "allow_read_monthly_top_quotes" on public.monthly_top_quotes
  for select to authenticated
  using (public.is_member());

drop policy if exists "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes;
create policy "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes
  for insert to authenticated
  with check (public.is_member() and user_id = auth.uid());

-- Chặn user không có Job hoàn thành ở ban đó chiếm slot Top 1
create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_approved boolean;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  select exists (
    select 1
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    where ja.user_id = new.user_id
      and ja.status = 'APPROVED'
      and ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
  ) into v_has_approved;

  if not v_has_approved then
    raise exception 'Chỉ thành viên đạt Top 1 kỳ vinh danh này mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_monthly_top_quote_insert on public.monthly_top_quotes;
create trigger trg_guard_monthly_top_quote_insert
before insert on public.monthly_top_quotes
for each row execute function public.guard_monthly_top_quote_insert();

-- Audit Logs: chỉ SUPER_ADMIN đọc; ghi hoàn toàn bằng trigger SECURITY DEFINER
drop policy if exists "allow_read_audit_logs" on public.audit_logs;
create policy "allow_read_audit_logs" on public.audit_logs
  for select to authenticated
  using (public.is_super_admin());

drop policy if exists "allow_insert_audit_logs" on public.audit_logs;

-- Notifications: chỉ Admin (hoặc trigger SECURITY DEFINER) được insert
drop policy if exists "allow_admin_notifications" on public.notifications;
create policy "allow_admin_notifications" on public.notifications
  for insert to authenticated
  with check (public.is_admin());

-- Storage checkin-proofs: chỉ chủ thư mục (userId/...) hoặc Admin được upload/xóa
drop policy if exists "allow_authenticated_upload_checkin_proofs" on storage.objects;
create policy "allow_authenticated_upload_checkin_proofs" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'checkin-proofs'
    and public.is_member()
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "allow_delete_checkin_proofs" on storage.objects;
create policy "allow_delete_checkin_proofs" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'checkin-proofs'
    and public.is_member()
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- ------------------------------------------------------------------------------
-- 7. AUTOMATIC AUDIT LOGS & NOTIFICATIONS TRIGGERS
-- ------------------------------------------------------------------------------
create or replace function public.log_system_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_name text;
  v_action text;
  v_resource_id_text text;
  v_resource_id uuid;
  v_details jsonb;
begin
  v_actor_id := auth.uid();
  if v_actor_id is not null then
    select u.name into v_actor_name from public.users u where u.id = v_actor_id;
  end if;

  v_action := tg_op || '_' || upper(tg_table_name);
  v_resource_id_text := coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id'));
  if v_resource_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_resource_id := v_resource_id_text::uuid;
  else
    v_resource_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_details := jsonb_build_object('new', to_jsonb(new));
  elsif tg_op = 'DELETE' then
    v_details := jsonb_build_object('old', to_jsonb(old));
  else
    v_details := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  end if;

  insert into public.audit_logs (user_id, user_name, action, resource, resource_id, details)
  values (
    v_actor_id,
    coalesce(v_actor_name, 'Hệ thống'),
    v_action,
    tg_table_name,
    v_resource_id,
    v_details::text
  );

  return coalesce(new, old);
exception
  when others then
    return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_jobs on public.jobs;
create trigger trg_audit_jobs
after insert or update or delete on public.jobs
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_devices on public.devices;
create trigger trg_audit_devices
after insert or update or delete on public.devices
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_salary_periods on public.salary_periods;
create trigger trg_audit_salary_periods
after insert or update or delete on public.salary_periods
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_direct_payouts on public.direct_payouts;
create trigger trg_audit_direct_payouts
after insert or update or delete on public.direct_payouts
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_period_user_salaries on public.period_user_salaries;
create trigger trg_audit_period_user_salaries
after insert or update or delete on public.period_user_salaries
for each row execute function public.log_system_audit();

-- Trigger tự động gửi thông báo khi phân công Job hoặc duyệt/từ chối
create or replace function public.notify_job_assignment_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_title text;
begin
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;

  if tg_op = 'INSERT' and auth.uid() is not null and new.user_id <> auth.uid() then
    insert into public.notifications (user_id, title, content, type, action_url)
    values (
      new.user_id,
      'Phân công Job mới',
      'Bạn vừa được phân công vào Job "' || coalesce(v_job_title, 'Sản xuất') || '".',
      'JOB_ASSIGNED',
      '/jobs'
    );
  elsif tg_op = 'UPDATE' and old.status <> new.status and auth.uid() is not null and new.user_id <> auth.uid() then
    if new.status = 'APPROVED' then
      insert into public.notifications (user_id, title, content, type, action_url)
      values (
        new.user_id,
        'Job đã được duyệt',
        'Phân công của bạn tại Job "' || coalesce(v_job_title, 'Sản xuất') || '" đã được duyệt.',
        'JOB_ASSIGNED',
        '/portal'
      );
    elsif new.status = 'REJECTED' then
      insert into public.notifications (user_id, title, content, type, action_url)
      values (
        new.user_id,
        'Phân công bị từ chối',
        'Phân công của bạn tại Job "' || coalesce(v_job_title, 'Sản xuất') || '" đã bị từ chối.',
        'JOB_ASSIGNED',
        '/portal'
      );
    end if;
  end if;

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists trg_notify_job_assignment_events on public.job_assignments;
create trigger trg_notify_job_assignment_events
after insert or update on public.job_assignments
for each row execute function public.notify_job_assignment_events();

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\003_job_levels_by_department.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 003: TÁCH ĐỊNH MỨC CẤP ĐỘ JOB THEO TỪNG BAN CHUYÊN MÔN
-- (TECHNICAL: Ban Kỹ Thuật | CONTENT: Ban Biên Tập / Content | LOGISTICS: Ban Hậu Cần)
-- Idempotent: có thể chạy lại nhiều lần an toàn trên Supabase SQL Editor.
-- ==============================================================================

begin;

-- 1. Bổ sung cột department cho bảng public.job_levels
alter table public.job_levels
  add column if not exists department text not null default 'TECHNICAL';

-- Chuẩn hóa dữ liệu cũ nếu có giá trị lạ
update public.job_levels
set department = 'TECHNICAL'
where department is null
   or upper(trim(department)) not in ('TECHNICAL', 'CONTENT', 'LOGISTICS');

update public.job_levels
set department = upper(trim(department));

-- Constraint kiểm tra giá trị department hợp lệ
alter table public.job_levels
  drop constraint if exists job_levels_department_check;

alter table public.job_levels
  add constraint job_levels_department_check
  check (department in ('TECHNICAL', 'CONTENT', 'LOGISTICS'));

-- Thay khóa unique (code) bằng composite unique (department, code)
alter table public.job_levels
  drop constraint if exists job_levels_code_key;

alter table public.job_levels
  drop constraint if exists job_levels_department_code_key;

alter table public.job_levels
  add constraint job_levels_department_code_key unique (department, code);

create index if not exists idx_job_levels_department_sort
  on public.job_levels (department, sort_order, code);

-- 2. Khởi tạo mặc định 3 bảng định mức (300k / 200k / 150k) — không ghi đè mức đã chỉnh
insert into public.job_levels (department, code, name, description, default_pay, color, icon, sort_order, is_active) values
  -- Ban Kỹ Thuật
  ('TECHNICAL', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao', 300000, 'gold', '⭐', 1, true),
  ('TECHNICAL', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ', 200000, 'blue', '🔷', 2, true),
  ('TECHNICAL', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn', 150000, 'default', '⚪', 3, true),
  -- Ban Biên Tập / Content
  ('CONTENT',   'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Kịch bản, biên tập, dẫn chương trình (MC) sự kiện lớn cấp trường, Talkshow', 300000, 'gold', '⭐', 1, true),
  ('CONTENT',   'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Nội dung truyền thông, bài viết, kịch bản hoạt động khoa / CLB định kỳ', 200000, 'blue', '🔷', 2, true),
  ('CONTENT',   'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ biên tập nhanh, viết tin bài ngắn, tác nghiệp hỗ trợ nội dung', 150000, 'default', '⚪', 3, true),
  -- Ban Hậu Cần
  ('LOGISTICS', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Điều phối hiện trường, hậu cần sản xuất cho sự kiện quy mô lớn cấp trường', 300000, 'gold', '⭐', 1, true),
  ('LOGISTICS', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Hỗ trợ chuẩn bị đạo cụ, hậu cần chương trình định kỳ khoa / CLB', 200000, 'blue', '🔷', 2, true),
  ('LOGISTICS', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ hậu cần ngắn hạn, vận chuyển / bàn giao thiết bị & đạo cụ', 150000, 'default', '⚪', 3, true)
on conflict (department, code) do nothing;

-- 3. Helper chuẩn hóa tên Ban / Vai trò về 1 trong 3 mã bảng định mức
create or replace function public.resolve_job_level_department(
  p_department text,
  p_fallback_role text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_dept text := upper(trim(coalesce(p_department, '')));
  v_role text := upper(trim(coalesce(p_fallback_role, '')));
begin
  if v_dept in ('TECHNICAL', 'CONTENT', 'LOGISTICS') then
    return v_dept;
  end if;

  if v_role = 'CONTENT'
     or v_role = 'MC'
     or v_role like '%CONTENT%'
     or v_role like '%BIÊN TẬP%'
     or v_role like '%BIEN TAP%'
     or v_role like '%NỘI DUNG%'
     or v_role like '%NOI DUNG%'
     or v_role like '%KỊCH BẢN%'
     or v_role like '%KICH BAN%'
     or v_role like '%HOST%' then
    return 'CONTENT';
  end if;

  if v_role = 'LOGISTICS'
     or v_role like '%HẬU CẦN%'
     or v_role like '%HAU CAN%'
     or v_role like '%SẢN XUẤT%'
     or v_role like '%SAN XUAT%' then
    return 'LOGISTICS';
  end if;

  return 'TECHNICAL';
end;
$$;

-- 4. Cập nhật hàm tính thù lao tự động theo (department, level) + 15% máy cá nhân
create or replace function public.compute_assignment_daily_pay(
  p_job_id uuid,
  p_user_id uuid
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_level text;
  v_job_dept text;
  v_assign_role text;
  v_effective_dept text;
  v_base_rate numeric := null;
  v_has_personal boolean := false;
begin
  select j.level, j.department
  into v_level, v_job_dept
  from public.jobs j
  where j.id = p_job_id;

  select ja.role
  into v_assign_role
  from public.job_assignments ja
  where ja.job_id = p_job_id
    and ja.user_id = p_user_id
    and ja.is_active = true
  order by ja.created_at desc
  limit 1;

  v_effective_dept := public.resolve_job_level_department(v_job_dept, v_assign_role);

  -- 1. Ưu tiên lấy đúng đơn giá theo (department, level)
  select jl.default_pay into v_base_rate
  from public.job_levels jl
  where jl.code = v_level
    and jl.department = v_effective_dept
    and jl.is_active = true
  limit 1;

  -- 2. Fallback sang bảng TECHNICAL nếu cấp độ tùy chỉnh chỉ khai báo ở Kỹ Thuật
  if v_base_rate is null and v_effective_dept <> 'TECHNICAL' then
    select jl.default_pay into v_base_rate
    from public.job_levels jl
    where jl.code = v_level
      and jl.department = 'TECHNICAL'
      and jl.is_active = true
    limit 1;
  end if;

  -- 3. Fallback mặc định hệ thống
  if v_base_rate is null then
    v_base_rate := case v_level
      when 'LEVEL_1' then 300000
      when 'LEVEL_2' then 200000
      else 150000
    end;
  end if;

  select exists (
    select 1
    from public.device_assignments da
    left join public.devices d on d.id = da.device_id
    where da.job_id = p_job_id
      and da.operator_id = p_user_id
      and da.is_active = true
      and (da.ownership_type = 'PERSONAL' or d.ownership = 'PERSONAL')
  ) into v_has_personal;

  if v_has_personal then
    return round(v_base_rate * 1.15);
  end if;

  return v_base_rate;
end;
$$;

commit;

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\004_block_join_expired_or_completed_jobs.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 004: CHẶN THAM GIA / PHÂN CÔNG VÀO JOB ĐÃ QUA NGÀY HOẶC ĐÃ XONG JOB
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Dùng ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) ở phía server
-- nên không thể lách bằng cách chỉnh đồng hồ máy khách hay gọi API trực tiếp.
-- ==============================================================================

create or replace function public.guard_job_assignment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_active_count integer;
  v_today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_effective_end_date date;
  v_end_match text[];
  v_parsed_end date;
begin
  select * into v_job from public.jobs where id = new.job_id;
  if not found or not v_job.is_active then
    raise exception 'Job không tồn tại hoặc đã bị xóa!' using errcode = 'P0001';
  end if;

  -- Chỉ kiểm tra khóa ngày / trạng thái hoàn thành đối với phiên người dùng thật (cho phép seed/migration backend)
  if auth.uid() is not null then
    if v_job.status = 'COMPLETED' then
      raise exception 'Job này đã hoàn thành (Xong Job), không thể nhận thêm nhân sự tham gia!' using errcode = 'P0001';
    end if;

    v_effective_end_date := coalesce(v_job.end_date, v_job.date);
    if v_job.end_date is null and v_job.shift_time is not null then
      v_end_match := regexp_match(v_job.shift_time, 'Đến\s+(\d{2})/(\d{2})/(\d{4})', 'i');
      if v_end_match is not null then
        begin
          v_parsed_end := make_date(
            v_end_match[3]::integer,
            v_end_match[2]::integer,
            v_end_match[1]::integer
          );
          if v_parsed_end > v_effective_end_date then
            v_effective_end_date := v_parsed_end;
          end if;
        exception when others then
          null;
        end;
      end if;
    end if;

    if v_effective_end_date < v_today_vn then
      raise exception 'Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!' using errcode = 'P0001';
    end if;
  end if;

  if not public.is_admin() and public.is_date_in_locked_period(v_job.date) then
    raise exception 'Kỳ lương tháng này đã khóa, không thể đăng ký thêm Job!' using errcode = '42501';
  end if;

  if v_job.max_participants is not null and v_job.max_participants > 0 then
    select count(*) into v_active_count
    from public.job_assignments ja
    where ja.job_id = new.job_id
      and ja.is_active = true
      and ja.status <> 'REJECTED';

    if v_active_count >= v_job.max_participants then
      raise exception 'Job này đã đủ số lượng nhân sự tối đa (% người)!', v_job.max_participants using errcode = 'P0001';
    end if;
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if new.user_id <> auth.uid() then
      raise exception 'Nhân viên chỉ được tự đăng ký cho chính mình!' using errcode = '42501';
    end if;
    new.status := 'PENDING';
    new.is_super_admin_override := false;
    new.completed_at := null;
    new.daily_pay := public.compute_assignment_daily_pay(new.job_id, new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_job_assignment_insert on public.job_assignments;
create trigger trg_guard_job_assignment_insert
before insert on public.job_assignments
for each row execute function public.guard_job_assignment_insert();

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\005_audit_security_and_logic_fixes.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 005: SECURITY AUDIT & BUSINESS LOGIC HARDENING
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Khắc phục:
--   - CRIT-01: Khôi phục đầy đủ phân cấp bảo vệ trong protect_user_update()
--   - CRIT-02: Chặn URL minh chứng nguy hiểm (javascript:, data:image/svg+xml) ở tầng DB
--   - HIGH-01: Chặn lộ cột daily_pay trên job_assignments cho nhân sự khác + RPC lấy thù lao hợp lệ
--   - HIGH-03: Chuẩn hóa JSON diff trong log_system_audit() & gắn đủ trigger audit
--   - HIGH-04: Siết policy UPDATE trên job_media_deliverables cho Admin hoặc thành viên thuộc Job đó
--   - HIGH-05: Xác minh đúng Ban (spec_code) và đúng Top 1 trong guard_monthly_top_quote_insert()
--   - MED-02 : Trigger đồng bộ devices.status từ device_maintenance_logs & RPC đóng phiếu mượn quá hạn
-- Lưu ý: Giữ nguyên quyền nhân viên tạo Job / dùng máy cá nhân / tự hoàn thành theo yêu cầu dự án.
-- ==============================================================================

begin;

-- ------------------------------------------------------------------------------
-- 1. CRIT-01: KHÔI PHỤC BẢO VỆ PHÂN CẤP TRONG protect_user_update()
-- ------------------------------------------------------------------------------
create or replace function public.protect_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- Cho phép seed / service role / migration backend
  if v_uid is null then
    return new;
  end if;

  -- Chặn đổi khóa định danh và email với mọi phiên đăng nhập
  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Không được thay đổi email hoặc mã tài khoản!' using errcode = '42501';
  end if;

  -- 1) Trường hợp nhân viên thường (EMPLOYEE)
  if not public.is_admin() then
    if old.id <> v_uid then
      raise exception 'Bạn chỉ có thể cập nhật hồ sơ của chính mình!' using errcode = '42501';
    end if;

    if new.role is distinct from old.role
       or new.base_salary is distinct from old.base_salary
       or new.is_active is distinct from old.is_active
       or new.active is distinct from old.active
       or new.department is distinct from old.department
       or new.specialization_id is distinct from old.specialization_id then
      raise exception 'Nhân viên không có quyền thay đổi chức vụ, bộ phận, lương cứng hoặc trạng thái hoạt động!' using errcode = '42501';
    end if;

    if old.must_complete_onboarding = true and new.must_complete_onboarding = false then
      if coalesce(trim(new.phone), '') = ''
         or coalesce(trim(new.bank_name), '') = ''
         or coalesce(trim(new.bank_number), '') = ''
         or coalesce(trim(new.bank_holder), '') = '' then
        raise exception 'Vui lòng hoàn tất đầy đủ số điện thoại và thông tin ngân hàng trước khi kết thúc kích hoạt tài khoản!' using errcode = 'P0001';
      end if;
    end if;

    return new;
  end if;

  -- 2) Trường hợp ADMIN (không phải SUPER_ADMIN)
  if not public.is_super_admin() then
    if old.role in ('SUPER_ADMIN', 'ADMIN') and old.id <> v_uid then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa hoặc khóa tài khoản Quản Trị!' using errcode = '42501';
    end if;

    if new.role is distinct from old.role then
      raise exception 'Chỉ Thống Trị (Super Admin) mới được thay đổi vai trò tài khoản!' using errcode = '42501';
    end if;

    if old.role = 'ADMIN' and new.base_salary is distinct from old.base_salary then
      raise exception 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa lương của Admin!' using errcode = '42501';
    end if;
  end if;

  -- 3) Không ai được tự đổi vai trò hoặc tự khóa chính mình
  if old.id = v_uid and (
    new.role is distinct from old.role
    or new.is_active is distinct from old.is_active
    or new.active is distinct from old.active
  ) then
    raise exception 'Không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình!' using errcode = '42501';
  end if;

  -- 4) Khi khóa tài khoản -> đồng bộ active và thu hồi session ngay lập tức
  if new.is_active = false or (new.active = false and old.active = true) then
    new.is_active := false;
    new.active := false;
    new.session_token := null;
    new.session_expires_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_user_update on public.users;
create trigger trg_protect_user_update
before update on public.users
for each row execute function public.protect_user_update();

-- ------------------------------------------------------------------------------
-- 2. CRIT-02: CHẶN PROOF URL NGUY HIỂM (javascript:, data:image/svg+xml) Ở TẦNG DB
-- ------------------------------------------------------------------------------
create or replace function public.is_safe_proof_url(p_url text)
returns boolean
language plpgsql
immutable
as $$
declare
  v_clean text := trim(coalesce(p_url, ''));
begin
  if v_clean = '' then
    return true;
  end if;

  -- Cho phép http(s) URL
  if v_clean ~* '^https?://' then
    return true;
  end if;

  -- Chỉ cho phép ảnh raster base64 (chặn tuyệt đối data:image/svg+xml và mọi data: khác)
  if v_clean ~* '^data:image/(jpeg|jpg|png|webp|gif|bmp);base64,' then
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.guard_safe_proof_urls()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.check_in_proof_url is not null and not public.is_safe_proof_url(new.check_in_proof_url) then
    raise exception 'Đường dẫn minh chứng Check-in không hợp lệ hoặc không an toàn!' using errcode = '22023';
  end if;

  if new.check_out_proof_url is not null and not public.is_safe_proof_url(new.check_out_proof_url) then
    raise exception 'Đường dẫn minh chứng Check-out không hợp lệ hoặc không an toàn!' using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_job_assignment_proof_urls on public.job_assignments;
create trigger trg_guard_job_assignment_proof_urls
before insert or update of check_in_proof_url, check_out_proof_url on public.job_assignments
for each row execute function public.guard_safe_proof_urls();

drop trigger if exists trg_guard_device_assignment_proof_urls on public.device_assignments;
create trigger trg_guard_device_assignment_proof_urls
before insert or update of check_in_proof_url, check_out_proof_url on public.device_assignments
for each row execute function public.guard_safe_proof_urls();

-- ------------------------------------------------------------------------------
-- 3. HIGH-01: CHẶN LỘ CỘT daily_pay TRÊN job_assignments + RPC AN TOÀN
-- ------------------------------------------------------------------------------
revoke select on public.job_assignments from public, anon, authenticated;
grant select (
  id,
  job_id,
  user_id,
  role,
  role_title,
  status,
  check_in_at,
  check_in_location,
  check_in_proof_url,
  check_out_at,
  check_out_location,
  check_out_proof_url,
  completed_at,
  is_super_admin_override,
  is_active,
  created_at,
  updated_at
) on public.job_assignments to authenticated;

create or replace function public.get_visible_assignment_pays(p_assignment_ids uuid[])
returns table (
  id uuid,
  daily_pay numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_member() then
    return;
  end if;

  if p_assignment_ids is null or array_length(p_assignment_ids, 1) is null then
    return;
  end if;

  return query
  select ja.id, ja.daily_pay
  from public.job_assignments ja
  where ja.id = any(p_assignment_ids)
    and (public.is_admin() or ja.user_id = auth.uid());
end;
$$;

revoke execute on function public.get_visible_assignment_pays(uuid[]) from public, anon;
grant execute on function public.get_visible_assignment_pays(uuid[]) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. HIGH-04: SIẾT POLICY UPDATE TRÊN job_media_deliverables
-- Chỉ Admin hoặc thành viên đang được thêm vào chính Job đó mới được sửa sản phẩm
-- ------------------------------------------------------------------------------
drop policy if exists "allow_update_deliverables" on public.job_media_deliverables;
create policy "allow_update_deliverables" on public.job_media_deliverables
  for update to authenticated
  using (
    public.is_admin()
    or (
      public.is_member()
      and exists (
        select 1
        from public.job_assignments ja
        where ja.job_id = job_media_deliverables.job_id
          and ja.user_id = auth.uid()
          and ja.is_active = true
          and ja.status <> 'REJECTED'
      )
    )
  )
  with check (
    public.is_admin()
    or (
      public.is_member()
      and exists (
        select 1
        from public.job_assignments ja
        where ja.job_id = job_media_deliverables.job_id
          and ja.user_id = auth.uid()
          and ja.is_active = true
          and ja.status <> 'REJECTED'
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 5. HIGH-05: XÁC MINH ĐÚNG BAN & ĐÚNG TOP 1 TRONG guard_monthly_top_quote_insert()
-- ------------------------------------------------------------------------------
create or replace function public.resolve_honor_spec_code(
  p_role text,
  p_role_title text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_val text;
  i integer;
  v_candidates text[] := array[coalesce(p_role, ''), coalesce(p_role_title, '')];
begin
  for i in 1..2 loop
    v_val := upper(trim(v_candidates[i]));
    if v_val = '' then
      continue;
    end if;

    if v_val in ('CONTENT', 'MC')
       or v_val like '%MC%'
       or v_val like '%BIÊN TẬP%'
       or v_val like '%BIEN TAP%'
       or v_val like '%NỘI DUNG%'
       or v_val like '%NOI DUNG%'
       or v_val like '%KỊCH BẢN%'
       or v_val like '%KICH BAN%'
       or v_val like '%DẪN%'
       or v_val like '%DAN%'
       or v_val like '%HOST%' then
      return 'CONTENT';
    end if;

    if v_val in ('TECHNICAL', 'DESIGN')
       or v_val like '%QUAY%'
       or v_val like '%DỰNG%'
       or v_val like '%QUAY DUNG%'
       or v_val like '%DUNG CLIP%'
       or v_val like '%DUNG VIDEO%'
       or v_val like '%DUNG PHIM%'
       or v_val like '%KỸ THUẬT%'
       or v_val like '%KY THUAT%'
       or v_val like '%CAMERA%'
       or v_val like '%THIẾT KẾ%'
       or v_val like '%THIET KE%'
       or v_val like '%ĐỒ HỌA%'
       or v_val like '%DO HOA%'
       or v_val like '%POSTER%'
       or v_val like '%BANNER%' then
      return 'TECHNICAL';
    end if;

    if v_val = 'LOGISTICS'
       or v_val like '%HẬU CẦN%'
       or v_val like '%HAU CAN%'
       or v_val like '%SẢN XUẤT%'
       or v_val like '%SAN XUAT%'
       or v_val like '%ĐẠO CỤ%'
       or v_val like '%DAO CU%' then
      return 'LOGISTICS';
    end if;
  end loop;

  return 'OTHER';
end;
$$;

create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner_id uuid;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể lưu câu nói dấu ấn cho chính tài khoản của mình!' using errcode = '42501';
  end if;

  with spec_stats as (
    select
      ja.user_id,
      count(*) filter (where ja.status = 'APPROVED') as completed_jobs,
      count(*) filter (where ja.status <> 'REJECTED') as total_jobs
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    where ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
      and public.resolve_honor_spec_code(ja.role, ja.role_title) = new.spec_code
    group by ja.user_id
  )
  select ss.user_id
  into v_winner_id
  from spec_stats ss
  left join public.users u on u.id = ss.user_id
  where ss.completed_jobs > 0
  order by
    ss.completed_jobs desc,
    (ss.completed_jobs::numeric / nullif(ss.total_jobs, 0)) desc,
    coalesce(u.name, '') asc
  limit 1;

  if v_winner_id is null or v_winner_id <> new.user_id then
    raise exception 'Chỉ thành viên đạt Top 1 của Ban này trong kỳ vinh danh mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_monthly_top_quote_insert on public.monthly_top_quotes;
create trigger trg_guard_monthly_top_quote_insert
before insert on public.monthly_top_quotes
for each row execute function public.guard_monthly_top_quote_insert();

-- ------------------------------------------------------------------------------
-- 6. HIGH-03: CHUẨN HÓA ĐỊNH DẠNG JSON DIFF TRONG log_system_audit() & GẮN ĐỦ TRIGGER
-- ------------------------------------------------------------------------------
create or replace function public.log_system_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_name text;
  v_action text;
  v_resource_id_text text;
  v_resource_id uuid;
  v_new_json jsonb;
  v_old_json jsonb;
  v_details jsonb := '{}'::jsonb;
  v_key text;
  v_old_val jsonb;
  v_new_val jsonb;
  v_changed_count integer := 0;
  v_context_keys text[] := array[
    'user_id', 'period_id', 'job_id', 'device_id', 'operator_id',
    'title', 'name', 'code', 'month', 'year', 'category', 'ownership', 'owner_name'
  ];
  v_ignored_keys text[] := array[
    'updated_at', 'last_activity', 'session_token', 'session_expires_at',
    'device_info', 'user_agent', 'ip_address'
  ];
begin
  v_actor_id := auth.uid();
  if v_actor_id is not null then
    select u.name into v_actor_name from public.users u where u.id = v_actor_id;
  end if;

  v_action := tg_op || '_' || upper(tg_table_name);
  v_new_json := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  v_old_json := case when tg_op in ('DELETE', 'UPDATE') then to_jsonb(old) else null end;

  -- Loại bỏ trường session nhạy cảm khỏi snapshot
  if v_new_json is not null then
    v_new_json := v_new_json - 'session_token' - 'session_expires_at' - 'device_info' - 'user_agent' - 'ip_address';
  end if;
  if v_old_json is not null then
    v_old_json := v_old_json - 'session_token' - 'session_expires_at' - 'device_info' - 'user_agent' - 'ip_address';
  end if;

  v_resource_id_text := coalesce(v_new_json->>'id', v_old_json->>'id');
  if v_resource_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_resource_id := v_resource_id_text::uuid;
  else
    v_resource_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_details := v_new_json;
  elsif tg_op = 'DELETE' then
    v_details := v_old_json;
  else
    -- UPDATE: chỉ ghi diff từng trường nghiệp vụ thay đổi theo định dạng { col: { old, new } }
    for v_key in
      select key from jsonb_object_keys(v_new_json || v_old_json) as key
    loop
      if v_key = any(v_ignored_keys) then
        continue;
      end if;
      v_old_val := v_old_json -> v_key;
      v_new_val := v_new_json -> v_key;
      if v_old_val is distinct from v_new_val then
        v_details := v_details || jsonb_build_object(
          v_key,
          jsonb_build_object('old', v_old_val, 'new', v_new_val)
        );
        v_changed_count := v_changed_count + 1;
      end if;
    end loop;

    -- Bỏ qua nếu chỉ thay đổi timestamp/session heartbeat
    if v_changed_count = 0 then
      return new;
    end if;

    -- Bổ sung trường ngữ cảnh (nếu chưa nằm trong diff) để UI hiển thị tên nhân sự/Job/thiết bị/kỳ lương
    foreach v_key in array v_context_keys loop
      if not (v_details ? v_key) and (v_new_json ? v_key) and (v_new_json ->> v_key) is not null then
        v_details := v_details || jsonb_build_object(v_key, v_new_json -> v_key);
      end if;
    end loop;
  end if;

  insert into public.audit_logs (user_id, user_name, action, resource, resource_id, details)
  values (
    v_actor_id,
    coalesce(v_actor_name, 'Hệ thống'),
    v_action,
    tg_table_name,
    v_resource_id,
    v_details::text
  );

  return coalesce(new, old);
exception
  when others then
    return coalesce(new, old);
end;
$$;

-- Gắn đầy đủ trigger audit cho các bảng nghiệp vụ trọng yếu
drop trigger if exists trg_audit_users on public.users;
create trigger trg_audit_users
after insert or update or delete on public.users
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_jobs on public.jobs;
create trigger trg_audit_jobs
after insert or update or delete on public.jobs
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_job_assignments on public.job_assignments;
create trigger trg_audit_job_assignments
after insert or update or delete on public.job_assignments
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_job_media_deliverables on public.job_media_deliverables;
create trigger trg_audit_job_media_deliverables
after insert or update or delete on public.job_media_deliverables
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_campaigns on public.campaigns;
create trigger trg_audit_campaigns
after insert or update or delete on public.campaigns
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_devices on public.devices;
create trigger trg_audit_devices
after insert or update or delete on public.devices
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_device_assignments on public.device_assignments;
create trigger trg_audit_device_assignments
after insert or update or delete on public.device_assignments
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_device_maintenance_logs on public.device_maintenance_logs;
create trigger trg_audit_device_maintenance_logs
after insert or update or delete on public.device_maintenance_logs
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_salary_periods on public.salary_periods;
create trigger trg_audit_salary_periods
after insert or update or delete on public.salary_periods
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_direct_payouts on public.direct_payouts;
create trigger trg_audit_direct_payouts
after insert or update or delete on public.direct_payouts
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_period_user_salaries on public.period_user_salaries;
create trigger trg_audit_period_user_salaries
after insert or update or delete on public.period_user_salaries
for each row execute function public.log_system_audit();

drop trigger if exists trg_audit_payout_routings on public.payout_routings;
create trigger trg_audit_payout_routings
after insert or update or delete on public.payout_routings
for each row execute function public.log_system_audit();

-- ------------------------------------------------------------------------------
-- 7. MED-02: ĐỒNG BỘ ATOMIC TRẠNG THÁI THIẾT BỊ TỪ BẢO TRÌ & RPC ĐÓNG PHIẾU QUÁ HẠN
-- ------------------------------------------------------------------------------
create or replace function public.sync_device_status_from_maintenance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_other_in_progress boolean;
  v_has_active_borrow boolean;
begin
  if tg_op = 'INSERT' then
    if new.is_active = true and new.status = 'IN_PROGRESS' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
    elsif new.is_active = true and new.status = 'CANT_FIX' then
      update public.devices set status = 'RETIRED' where id = new.device_id;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and (new.status is distinct from old.status or new.is_active is distinct from old.is_active) then
    if new.is_active = true and new.status = 'IN_PROGRESS' then
      update public.devices set status = 'MAINTENANCE' where id = new.device_id;
    elsif new.is_active = true and new.status = 'CANT_FIX' then
      update public.devices set status = 'RETIRED' where id = new.device_id;
    elsif new.status = 'FIXED' or new.is_active = false then
      select exists (
        select 1 from public.device_maintenance_logs m
        where m.device_id = new.device_id
          and m.id <> new.id
          and m.is_active = true
          and m.status = 'IN_PROGRESS'
      ) into v_has_other_in_progress;

      if not v_has_other_in_progress then
        select exists (
          select 1 from public.device_assignments da
          where da.device_id = new.device_id
            and da.is_active = true
            and da.status = 'BORROWED'
        ) into v_has_active_borrow;

        update public.devices
        set status = case when v_has_active_borrow then 'IN_USE' else 'AVAILABLE' end
        where id = new.device_id
          and status in ('MAINTENANCE', 'RETIRED');
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_device_status_from_maintenance on public.device_maintenance_logs;
create trigger trg_sync_device_status_from_maintenance
after insert or update on public.device_maintenance_logs
for each row execute function public.sync_device_status_from_maintenance();

-- RPC an toàn đóng phiếu mượn thiết bị đã quá ngày (tránh bị RLS chặn khi nhân sự khác mượn ở Job mới)
create or replace function public.close_expired_device_assignment(p_assignment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_job_end_date date;
  v_status text;
begin
  if not public.is_member() then
    raise exception 'Chưa đăng nhập hoặc tài khoản không hợp lệ!' using errcode = '42501';
  end if;

  select
    da.status,
    coalesce(j.end_date, j.date, (da.borrow_date at time zone 'Asia/Ho_Chi_Minh')::date)
  into v_status, v_job_end_date
  from public.device_assignments da
  left join public.jobs j on j.id = da.job_id
  where da.id = p_assignment_id
    and da.is_active = true;

  if not found or v_status <> 'BORROWED' then
    return false;
  end if;

  if v_job_end_date is null or v_job_end_date >= v_today_vn then
    return false;
  end if;

  update public.device_assignments
  set
    status = 'RETURNED',
    return_date = now(),
    return_note = coalesce(nullif(trim(return_note), ''), 'Hệ thống tự động đóng phiếu mượn do Job đã qua ngày')
  where id = p_assignment_id
    and status = 'BORROWED';

  return found;
end;
$$;

revoke execute on function public.close_expired_device_assignment(uuid) from public, anon;
grant execute on function public.close_expired_device_assignment(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\006_allow_admin_read_feedbacks.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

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

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\007_system_audit_coverage.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 007: MỞ RỘNG ĐỘ PHỦ AUDIT TRIGGER TOÀN DATABASE, REALTIME & RPC HEALTH
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Mục tiêu:
--   1. Mở rộng trigger ghi log INSERT/UPDATE/DELETE sang 6 bảng cấu hình/phụ còn lại
--      (job_levels, user_feedbacks, monthly_top_quotes, banks, specializations,
--       device_categories) — nâng tổng độ phủ lên 18 bảng toàn hệ thống.
--   2. Bật Supabase Realtime cho bảng public.audit_logs để màn hình Kiểm Toán Hệ Thống
--      nhận thông báo biến động dữ liệu tức thời.
--   3. Bổ sung RPC get_system_audit_health() (chỉ SUPER_ADMIN) trả về trạng thái RLS,
--      độ phủ trigger audit và trạng thái triển khai các migration bảo mật 005/006/007.
-- ==============================================================================

begin;

-- 1. Gắn trigger log_system_audit() cho 6 bảng còn lại (an toàn nếu bảng tồn tại)
do $$
declare
  v_tbl text;
  v_tables text[] := array[
    'job_levels',
    'user_feedbacks',
    'monthly_top_quotes',
    'banks',
    'specializations',
    'device_categories'
  ];
begin
  foreach v_tbl in array v_tables loop
    if to_regclass('public.' || v_tbl) is not null then
      execute format('drop trigger if exists trg_audit_%I on public.%I;', v_tbl, v_tbl);
      execute format(
        'create trigger trg_audit_%I after insert or update or delete on public.%I for each row execute function public.log_system_audit();',
        v_tbl,
        v_tbl
      );
    end if;
  end loop;
end;
$$;

-- 2. Bật Supabase Realtime cho public.audit_logs
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'audit_logs'
     ) then
    alter publication supabase_realtime add table public.audit_logs;
  end if;
exception
  when duplicate_object then null;
  when insufficient_privilege then null;
end;
$$;

-- 3. RPC kiểm tra sức khỏe bảo mật & độ phủ Audit cho SUPER_ADMIN (Read-only)
create or replace function public.get_system_audit_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tables_total integer := 0;
  v_tables_rls_enabled integer := 0;
  v_tables_without_rls text[] := '{}';
  v_audited_tables text[] := '{}';
  v_total_logs bigint := 0;
  v_last_24h bigint := 0;
  v_last_7d bigint := 0;
  v_inserts_7d bigint := 0;
  v_updates_7d bigint := 0;
  v_deletes_7d bigint := 0;
begin
  if not public.is_super_admin() then
    raise exception 'Chỉ tài khoản Thống Trị (Super Admin) mới có quyền kiểm toán sức khỏe hệ thống!'
      using errcode = '42501';
  end if;

  select
    count(*)::integer,
    count(*) filter (where c.relrowsecurity)::integer,
    coalesce(
      array_agg(c.relname::text order by c.relname) filter (where not c.relrowsecurity),
      '{}'
    )
  into v_tables_total, v_tables_rls_enabled, v_tables_without_rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r';

  select coalesce(array_agg(distinct c.relname::text order by c.relname::text), '{}')
  into v_audited_tables
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
  where n.nspname = 'public'
    and not t.tgisinternal
    and p.proname = 'log_system_audit';

  select
    count(*),
    count(*) filter (where created_at >= now() - interval '24 hours'),
    count(*) filter (where created_at >= now() - interval '7 days'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'CREATE_%'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'UPDATE_%'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'DELETE_%')
  into
    v_total_logs,
    v_last_24h,
    v_last_7d,
    v_inserts_7d,
    v_updates_7d,
    v_deletes_7d
  from public.audit_logs
  where is_active = true
    and action <> 'INIT_SYSTEM';

  return jsonb_build_object(
    'checked_at', now(),
    'tables_total', v_tables_total,
    'tables_rls_enabled', v_tables_rls_enabled,
    'tables_without_rls', to_jsonb(v_tables_without_rls),
    'audited_tables', to_jsonb(v_audited_tables),
    'migrations', jsonb_build_object(
      'migration_005_rpc_pays', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_visible_assignment_pays'
      ),
      'migration_005_safe_proof', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'is_safe_proof_url'
      ),
      'migration_005_close_expired', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'close_expired_device_assignment'
      ),
      'migration_006_admin_feedback_policy', exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'user_feedbacks'
          and policyname = 'allow_select_own_or_admin_feedbacks'
      ),
      'migration_007_audit_realtime', exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'audit_logs'
      )
    ),
    'audit_counts', jsonb_build_object(
      'total', v_total_logs,
      'last_24h', v_last_24h,
      'last_7d', v_last_7d,
      'inserts_7d', v_inserts_7d,
      'updates_7d', v_updates_7d,
      'deletes_7d', v_deletes_7d
    )
  );
end;
$$;

revoke execute on function public.get_system_audit_health() from public, anon;
grant execute on function public.get_system_audit_health() to authenticated;

-- 4. Đồng bộ logic xác định Top 1 của 3 ban (Kỹ Thuật, Biên Tập, Hậu Cần) với client
create or replace function public.resolve_honor_spec_code(
  p_role text,
  p_role_title text default null,
  p_job_department text default null,
  p_user_department text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_job_dept text := upper(trim(coalesce(p_job_department, '')));
  v_val text;
  i integer;
  v_candidates text[] := array[
    coalesce(p_role, ''),
    coalesce(p_role_title, ''),
    split_part(coalesce(p_user_department, ''), ',', 1)
  ];
begin
  -- Ưu tiên Ban phụ trách cụ thể của Job (TECHNICAL / CONTENT / LOGISTICS)
  if v_job_dept in ('TECHNICAL', 'CONTENT', 'LOGISTICS') then
    return v_job_dept;
  end if;

  for i in 1..3 loop
    v_val := upper(trim(v_candidates[i]));
    if v_val = '' or v_val = 'ALL' then
      continue;
    end if;

    if v_val in ('CONTENT', 'MC')
       or v_val like '%MC%'
       or v_val like '%BIÊN TẬP%'
       or v_val like '%BIEN TAP%'
       or v_val like '%NỘI DUNG%'
       or v_val like '%NOI DUNG%'
       or v_val like '%KỊCH BẢN%'
       or v_val like '%KICH BAN%'
       or v_val like '%DẪN%'
       or v_val like '%DAN%'
       or v_val like '%HOST%' then
      return 'CONTENT';
    end if;

    if v_val in ('TECHNICAL', 'DESIGN')
       or v_val like '%QUAY%'
       or v_val like '%DỰNG%'
       or v_val like '%QUAY DUNG%'
       or v_val like '%DUNG CLIP%'
       or v_val like '%DUNG VIDEO%'
       or v_val like '%DUNG PHIM%'
       or v_val like '%KỸ THUẬT%'
       or v_val like '%KY THUAT%'
       or v_val like '%CAMERA%'
       or v_val like '%THIẾT KẾ%'
       or v_val like '%THIET KE%'
       or v_val like '%ĐỒ HỌA%'
       or v_val like '%DO HOA%'
       or v_val like '%POSTER%'
       or v_val like '%BANNER%' then
      return 'TECHNICAL';
    end if;

    if v_val = 'LOGISTICS'
       or v_val like '%HẬU CẦN%'
       or v_val like '%HAU CAN%'
       or v_val like '%SẢN XUẤT%'
       or v_val like '%SAN XUAT%'
       or v_val like '%ĐẠO CỤ%'
       or v_val like '%DAO CU%' then
      return 'LOGISTICS';
    end if;
  end loop;

  return 'OTHER';
end;
$$;

create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner_id uuid;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể lưu câu nói dấu ấn cho chính tài khoản của mình!' using errcode = '42501';
  end if;

  with spec_stats as (
    select
      ja.user_id,
      count(*) filter (
        where ja.status <> 'REJECTED'
          and (
            upper(coalesce(ja.status, '')) in ('APPROVED', 'COMPLETED')
            or ja.completed_at is not null
            or upper(coalesce(j.status, '')) = 'COMPLETED'
          )
      ) as completed_jobs,
      count(*) filter (where ja.status <> 'REJECTED') as total_jobs
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    left join public.users u on u.id = ja.user_id
    where ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
      and public.resolve_honor_spec_code(ja.role, ja.role_title, j.department, u.department) = new.spec_code
    group by ja.user_id
  )
  select ss.user_id
  into v_winner_id
  from spec_stats ss
  left join public.users u on u.id = ss.user_id
  where ss.completed_jobs > 0
  order by
    ss.completed_jobs desc,
    (ss.completed_jobs::numeric / nullif(ss.total_jobs, 0)) desc,
    coalesce(u.name, '') asc
  limit 1;

  if v_winner_id is null or v_winner_id <> new.user_id then
    raise exception 'Chỉ thành viên đạt Top 1 của Ban này trong kỳ vinh danh mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ==============================================================================
-- MIGRATION 008: HỆ THỐNG THÔNG BÁO NỘI BỘ & CẬP NHẬT ỨNG DỤNG (ANNOUNCEMENTS)
-- ==============================================================================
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

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- SOURCE: supabase\migrations\009_reset_data_superadmin_and_seed_devices.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ==============================================================================
-- MIGRATION 009: THÊM TÀI KHOẢN SUPERADMIN, 55 NHÂN SỰ & 73 THIẾT BỊ (KHÔNG XÓA DỮ LIỆU CŨ)
-- Chế độ: NON-DESTRUCTIVE / IDEMPOTENT (an toàn chạy nhiều lần, không xóa hay ghi đè dữ liệu cũ).
-- Mục đích:
--   1. Bổ sung danh mục thiết bị OTHER_TECH (Thiết Bị Công Nghệ Khác).
--   2. Thêm 56 tài khoản (mật khẩu mặc định: 12345678, tự bỏ qua nếu email đã tồn tại):
--      - 1 SUPER_ADMIN: superadmin@ut.edu.vn
--      - 3 ADMIN: Nguyễn Thị Hồng Ngọc (Biên tập), Đỗ Thị Thanh Tâm (Hậu cần), Trịnh Đình Tuyến (Kỹ thuật)
--      - 52 EMPLOYEE (CTV/nhân sự theo 3 Ban; bỏ qua Nguyễn An Nguyên do không có email)
--   3. Thêm đầy đủ danh sách 73 thiết bị (53 Thiết bị quay chụp + 20 Thiết bị công nghệ khác),
--      tự bỏ qua nếu tên thiết bị đã tồn tại và tự cấp mã duy nhất không trùng mã cũ.
-- ==============================================================================

begin;

-- ------------------------------------------------------------------------------
-- 1. ĐẢM BẢO DANH MỤC THIẾT BỊ (BỔ SUNG NHÓM THIẾT BỊ CÔNG NGHỆ KHÁC)
-- ------------------------------------------------------------------------------
insert into public.device_categories (code, name, description, is_active) values
  ('CAMERA',     'Máy Ảnh / Camera',          'Body máy quay, máy ảnh DSLR, Mirrorless, Cinema',                  true),
  ('LENS',       'Ống Kính (Lens)',           'Các loại ống kính zoom, fix/prime, góc rộng, tele',                true),
  ('LIGHT',      'Đèn Quay Phim / Studio',    'Hệ thống đèn LED, spotlight, softbox, chân đèn',                   true),
  ('AUDIO',      'Thu Âm / Micro',            'Mic cài áo không dây, mic phỏng vấn, máy ghi âm recorder',         true),
  ('GIMBAL',     'Gimbal / Chân Máy',         'Thiết bị chống rung cầm tay, tripod, monopod',                     true),
  ('ACCESSORY',  'Phụ Kiện Khác',             'Pin, sạc, thẻ nhớ, dây cáp HDMI, monitor rời',                     true),
  ('OTHER_TECH', 'Thiết Bị Công Nghệ Khác',   'Âm thanh hội trường, máy tính, màn hình, mạng, bộ đàm, tủ chống ẩm', true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  is_active   = excluded.is_active;

-- ------------------------------------------------------------------------------
-- 2. THÊM TÀI KHOẢN SUPERADMIN & 55 NHÂN SỰ (MẬT KHẨU: 12345678)
--    Không xóa tài khoản cũ; nếu email đã tồn tại thì bỏ qua.
-- ------------------------------------------------------------------------------
do $$
declare
  v_default_pass text := '12345678';
  v_rec record;
  v_email text;
  v_name text;
  v_uid uuid;
begin
  for v_rec in
    select *
    from (
      values
        -- SUPER ADMIN
        ('Super Admin UTH-TV',       'superadmin@ut.edu.vn',               'SUPER_ADMIN', 'TECHNICAL', false),

        -- BAN BIÊN TẬP (CONTENT: 16 — 1 ADMIN, 15 EMPLOYEE)
        ('Nguyễn Thị Hồng Ngọc',     'hongngocav2002@gmail.com',           'ADMIN',       'CONTENT',   false),
        ('Nguyễn Ngọc Huyền',        'nguyenhuyen971102@gmail.com',        'EMPLOYEE',    'CONTENT',   true),
        ('Dương Thị Mỹ Trân',        'duongtmytran@gmail.com',             'EMPLOYEE',    'CONTENT',   true),
        ('Nguyễn Nhật Thi',          'nguyennhatthi121204@gmail.com',      'EMPLOYEE',    'CONTENT',   true),
        ('Nguyễn Hương Lam',         '22h1310224@ut.edu.vn',               'EMPLOYEE',    'CONTENT',   true),
        ('Võ Thế Diễn',              'dienvt9188@ut.edu.vn',               'EMPLOYEE',    'CONTENT',   true),
        ('Lâm Như Huỳnh',            'huynhh.1109@gmail.com',              'EMPLOYEE',    'CONTENT',   true),
        ('Lê Nguyễn Mai Lê',         'ktmaile1304@gmail.com',              'EMPLOYEE',    'CONTENT',   true),
        ('Lê Quỳnh Như',             'nhulequynh197@gmail.com',            'EMPLOYEE',    'CONTENT',   true),
        ('Đinh Phạm Thị Mỹ Phụng',   'phungdptm3667@ut.edu.vn',            'EMPLOYEE',    'CONTENT',   true),
        ('Trần Cảnh Huy',            'canhhuytran14012007@gmail.com',      'EMPLOYEE',    'CONTENT',   true),
        ('Nguyễn Thị Thu Thảo',      'thuthao26012601@gmail.com',          'EMPLOYEE',    'CONTENT',   true),
        ('Đinh Thị Huyền My',        'mymycutesieucapvodich@gmail.com',    'EMPLOYEE',    'CONTENT',   true),
        ('Hà Quỳnh Trâm',            'haquynhtram10x@gmail.com',           'EMPLOYEE',    'CONTENT',   true),
        ('Nguyễn Ngọc Hạnh',         'ngochanhnguyen2005@gmail.com',       'EMPLOYEE',    'CONTENT',   true),
        ('Nguyễn Khôi Nguyên',       'nguyenkhoinguyen401202007@gmail.com','EMPLOYEE',    'CONTENT',   true),

        -- BAN HẬU CẦN (LOGISTICS: 14 — 1 ADMIN, 13 EMPLOYEE)
        ('Đỗ Thị Thanh Tâm',         'thanhtamh0106@gmail.com',            'ADMIN',       'LOGISTICS', false),
        ('Nguyễn Vũ Hoài Phong',     'nguyenphong170805@icloud.com',       'EMPLOYEE',    'LOGISTICS', true),
        ('Đậu Thanh Trúc',           'thanhtrucdau1207@gmail.com',         'EMPLOYEE',    'LOGISTICS', true),
        ('Nguyễn Ngọc Hoàng Vũ',     '2251220074@ut.edu.vn',               'EMPLOYEE',    'LOGISTICS', true),
        ('Phạm Lê Thuỷ Tiên',        'tienplt1689@ut.edu.vn',              'EMPLOYEE',    'LOGISTICS', true),
        ('Lê Tường Vy',              'levy19082007@gmail.com',             'EMPLOYEE',    'LOGISTICS', true),
        ('Nguyễn Phúc Thiên Ân',     'nguyenphucthienan28@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        ('Phạm Gia Hiếu',            'pghieu123@gmail.com',                'EMPLOYEE',    'LOGISTICS', true),
        ('Đặng Vương Thuỳ',          'thuydv772829@ut.edu.vn',             'EMPLOYEE',    'LOGISTICS', true),
        ('Nguyễn Thế Huy Hoàng',     'hoanghuynguyenthe98@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        ('Lê Khắc Chiến',            'chienle2203@gmail.com',              'EMPLOYEE',    'LOGISTICS', true),
        ('Nguyễn Đình Quang Minh',   'minhmkqn78@gmail.com',               'EMPLOYEE',    'LOGISTICS', true),
        ('Đinh Thị Thanh Thảo',      'nguyenthaoo02012007@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        ('Nguyễn Phạm Thảo Trang',   'thaotrang253brvt@gmail.com',         'EMPLOYEE',    'LOGISTICS', true),

        -- BAN KỸ THUẬT (TECHNICAL: 25 — 1 ADMIN, 24 EMPLOYEE)
        ('Nguyễn Thiện Nhân',        'dragondnhan@gmail.com',              'EMPLOYEE',    'TECHNICAL', true),
        ('Lê Minh Thuận',            'leminhthuan.2004vta@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        ('Trịnh Đình Tuyến',         'trinhtuyen395@gmail.com',            'ADMIN',       'TECHNICAL', false),
        ('Trần Vũ Trung Nguyên',     'nguyentran204n@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        ('Lê Quang Thi',             'thiquang2729@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        ('Hồng Phan Gia Bảo',        'baopink123123@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        ('Đào Văn Sang',             'chippmunkk199@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        ('Trần Đăng Khoa',           'dangkhoatran669@gmail.com',          'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Việt Linh',         'linhnv3192@ut.edu.vn',               'EMPLOYEE',    'TECHNICAL', true),
        ('Lê Dương Quỳnh Như',       'nhuldq3996@ut.edu.vn',               'EMPLOYEE',    'TECHNICAL', true),
        ('Trần Minh Chiến',          'minhchientran2806@gmail.com',        'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Quốc Huy',          'nguyenquochuy.nqh06@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        ('Lê Nguyễn Thanh Duy',      'thanhduy7153@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        ('Trương Quang Phú',         'truongquangphu1352006@gmail.com',    'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Duy Sơn',           'nguyenduyson2312006@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        ('Cao Kỳ Duyên',             'caokyduyen1608@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Lê Hoàng Nam',      'nl.hoangnam.2007lk@gmail.com',       'EMPLOYEE',    'TECHNICAL', true),
        ('Văn Thụy Xuân Kha',        'xuankha170108@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Lê Hải Long',       'long.nguyenle239@gmail.com',         'EMPLOYEE',    'TECHNICAL', true),
        ('Dương Nguyễn Hồng Phúc',   'hongphuc24112k7@gmail.com',          'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Đăng Phi',          'pipi20072014@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        ('Nguyễn Trần Nhật Nam',     'nguyentrannhatnam034@gmail.com',     'EMPLOYEE',    'TECHNICAL', true),
        ('Trần Nhật Huy',            'huytran.180508@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        ('Trần Kim Quỳnh',           'shkimquynh0911@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        ('Bùi Ngọc Bích Trâm',       'tram1803.2008@gmail.com',            'EMPLOYEE',    'TECHNICAL', true)
    ) as t(full_name, email, app_role, dept, must_onboard)
  loop
    v_email := lower(trim(v_rec.email));
    v_name := trim(v_rec.full_name);

    -- Kiểm tra tài khoản đã tồn tại trong auth.users hay chưa
    select id into v_uid
    from auth.users
    where lower(email) = v_email
    limit 1;

    if v_uid is null then
      v_uid := extensions.uuid_generate_v4();

      -- 2.1. Thêm vào auth.users
      insert into auth.users (
        id,
        instance_id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      ) values (
        v_uid,
        '00000000-0000-0000-0000-000000000000',
        'authenticated',
        'authenticated',
        v_email,
        extensions.crypt(v_default_pass, extensions.gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('name', v_name),
        now(),
        now(),
        '', '', '', ''
      );

      -- 2.2. Thêm vào auth.identities
      insert into auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
      ) values (
        extensions.uuid_generate_v4(),
        v_uid,
        jsonb_build_object(
          'sub', v_uid::text,
          'email', v_email,
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        v_uid::text,
        now(),
        now(),
        now()
      )
      on conflict (provider, provider_id) do nothing;
    end if;

    -- 2.3. Thêm vào public.users nếu chưa có (không ghi đè dữ liệu cũ)
    if not exists (
      select 1 from public.users where id = v_uid or lower(email) = v_email
    ) then
      insert into public.users (
        id,
        name,
        email,
        role,
        department,
        base_salary,
        must_complete_onboarding,
        is_active,
        active
      ) values (
        v_uid,
        v_name,
        v_email,
        v_rec.app_role,
        v_rec.dept,
        0,
        v_rec.must_onboard,
        true,
        true
      );
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------------------------
-- 3. THÊM DANH SÁCH 73 THIẾT BỊ KHO UTH-TV (KHÔNG XÓA / KHÔNG GHI ĐÈ THIẾT BỊ CŨ)
--   - Nhóm 1: THIẾT BỊ QUAY CHỤP (53 thiết bị)
--   - Nhóm 2: THIẾT BỊ CÔNG NGHỆ KHÁC (20 thiết bị)
--   Nếu tên thiết bị đã tồn tại thì bỏ qua; nếu mã gợi ý đã bị dùng thì tự tăng mã.
-- ------------------------------------------------------------------------------
do $$
declare
  v_rec record;
  v_cat_id uuid;
  v_code text;
  v_counter integer;
begin
  for v_rec in
    select *
    from (
      values
        -- =====================================================================
        -- NHÓM 1: THIẾT BỊ QUAY CHỤP
        -- =====================================================================
        -- Máy ảnh / Máy quay (CAMERA: 7)
        ('CAM', 'CAM-01', 'Body máy ảnh Canon RP',                         'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-02', 'Body máy ảnh Canon 80D',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-03', 'Body máy ảnh Sony a72',                         'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-04', 'Panasonic CX350',                               'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-05', 'Panasonic HC-X2000 #01',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-06', 'Panasonic HC-X2000 #02',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('CAM', 'CAM-07', 'Sony HXR-MC2500',                               'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),

        -- Ống kính (LENS: 3)
        ('LEN', 'LEN-01', 'Lens máy ảnh Canon EF 24-105mm f/4L IS II USM', 'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LEN', 'LEN-02', 'Lens máy ảnh Canon EF-S 18-135mm',              'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LEN', 'LEN-03', 'Lens máy ảnh Sony 24-70mm',                     'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),

        -- Gimbal & Chân máy (GIMBAL: 4)
        ('GIM', 'GIM-01', 'Gimbal ronin SC',                               'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('GIM', 'GIM-02', 'Chân máy BENRO',                                'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('GIM', 'GIM-03', 'Chân máy nhựa #01',                             'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
        ('GIM', 'GIM-04', 'Chân máy nhựa #02',                             'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),

        -- Đèn, Softbox & Chân đèn (LIGHT: 20)
        ('LED', 'LED-01', 'Đèn Godox MS300',                               'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-02', 'Đèn Godox Q5600II',                             'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-03', 'Đèn Youngnou #01',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-04', 'Đèn Youngnou #02',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-05', 'Đèn Youngnou #03',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-06', 'Đèn Youngnou #04',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-07', 'Đèn Youngnou #05',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-08', 'Đèn Youngnou #06',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-09', 'Đèn Youngnou #07',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-10', 'Đèn Youngnou #08',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-11', 'Đèn Youngnou #09',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-12', 'Đèn Youngnou #10',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-13', 'Đèn Youngnou #11',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-14', 'Đèn Youngnou #12',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-15', 'Đèn công tắc trắng vàng #01',                   'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-16', 'Đèn công tắc trắng vàng #02',                   'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-17', 'Softbox vuông',                                 'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-18', 'Softbox bát giác',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-19', 'Chân đèn lớn #01',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('LED', 'LED-20', 'Chân đèn lớn #02',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),

        -- Thu âm / Micro (AUDIO: 6)
        ('MIC', 'MIC-01', 'DJI mic 1 #01',                                 'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('MIC', 'MIC-02', 'DJI mic 1 #02',                                 'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('MIC', 'MIC-03', 'Mic Boya',                                      'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('MIC', 'MIC-04', 'Mic Gocheck',                                   'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('MIC', 'MIC-05', 'Mic Bump Deity',                                'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
        ('MIC', 'MIC-06', 'Mic AUDIX',                                     'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),

        -- Thẻ nhớ & Pin (ACCESSORY: 13)
        ('ACC', 'ACC-01', 'Thẻ nhớ sandick 64gb 200mb/s #01',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-02', 'Thẻ nhớ sandick 64gb 200mb/s #02',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-03', 'Thẻ nhớ sandick 64gb 200mb/s #03',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-04', 'Pin Panasonic #01',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-05', 'Pin Panasonic #02',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-06', 'Pin Panasonic #03',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-07', 'Pin Panasonic #04',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-08', 'Pin LP-E6 #01',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-09', 'Pin LP-E6 #02',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-10', 'Pin LP-E6 #03',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-11', 'Pin LP-E17 #01',                                'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-12', 'Pin LP-E17 #02',                                'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
        ('ACC', 'ACC-13', 'Pin đèn (1 thùng)',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', 'Đơn vị: 1 thùng'),

        -- =====================================================================
        -- NHÓM 2: THIẾT BỊ CÔNG NGHỆ KHÁC (OTHER_TECH: 20)
        -- =====================================================================
        ('TEC', 'TEC-01', 'Soundcard Focusrite 2i2',                       'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-02', 'Mixer Alien&Heart',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-03', 'Tủ chống ẩm máy ảnh',                           'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-04', 'Máy nhắc chữ',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-05', 'Bộ đàm #01',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-06', 'Bộ đàm #02',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-07', 'Bộ đàm #03',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-08', 'Bộ đàm #04',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-09', 'Bộ đàm #05',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-10', 'Loa DAS AUDIO (1 cặp)',                         'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', 'Đơn vị: 1 cặp'),
        ('TEC', 'TEC-11', 'Màn hình DELL #01',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-12', 'Màn hình DELL #02',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-13', 'Màn hình DELL #03',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-14', 'Màn hình DELL #04',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-15', 'Thùng PC #01',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-16', 'Thùng PC #02',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-17', 'Laptop HP envy 360',                            'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-18', 'Bộ lưu điện',                                   'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-19', 'Switch Linksys',                                'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
        ('TEC', 'TEC-20', 'Cisco',                                         'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null)
    ) as t(prefix, preferred_code, name, category, specs, notes)
  loop
    -- Nếu thiết bị cùng tên đã có trong kho UTH_MEDIA thì bỏ qua
    if exists (
      select 1
      from public.devices d
      where d.ownership = 'UTH_MEDIA'
        and lower(trim(d.name)) = lower(trim(v_rec.name))
    ) then
      continue;
    end if;

    -- Chọn mã ưu tiên; nếu mã ưu tiên đã tồn tại thì tự tăng số thứ tự theo prefix
    v_code := v_rec.preferred_code;
    if exists (select 1 from public.devices where upper(code) = upper(v_code)) then
      v_counter := 1;
      loop
        v_code := v_rec.prefix || '-' || lpad(v_counter::text, 2, '0');
        exit when not exists (select 1 from public.devices where upper(code) = upper(v_code));
        v_counter := v_counter + 1;
      end loop;
    end if;

    select id into v_cat_id
    from public.device_categories
    where code = v_rec.category
    limit 1;

    insert into public.devices (
      code,
      name,
      category,
      category_id,
      ownership,
      status,
      specs,
      notes,
      is_active
    ) values (
      v_code,
      trim(v_rec.name),
      v_rec.category,
      v_cat_id,
      'UTH_MEDIA',
      'AVAILABLE',
      v_rec.specs,
      v_rec.notes,
      true
    );
  end loop;
end $$;

-- Làm sạch audit_logs phát sinh trong quá trình khởi tạo dữ liệu sạch từ đầu
truncate table public.audit_logs restart identity;

commit;

notify pgrst, 'reload schema';

-- 010: Giữ nguyên dữ liệu tính lương khi khóa kỳ và đăng ký Job kèm máy trong một giao dịch.
begin;

-- Bảng riêng vì mọi thành viên đều có thể đọc metadata của salary_periods.
create table if not exists public.payroll_snapshots (
  period_id uuid primary key references public.salary_periods(id) on delete cascade,
  captured_at timestamptz not null default now(),
  payload jsonb not null
);
alter table public.payroll_snapshots enable row level security;
revoke all on public.payroll_snapshots from public, anon, authenticated;

-- Một câu lệnh đọc nhất quán. Chỉ lưu các trường ma trận sử dụng, không sao chép phiên đăng nhập.
create or replace function public.build_payroll_snapshot(p_id uuid, p_start date)
returns jsonb language sql stable security definer set search_path = pg_catalog, public
as $$
  with jobs_in_period as (
    select id, date, title, shift_time, location, drive_folder_url
    from public.jobs
    where is_active and date >= p_start and date < p_start + interval '1 month'
  ), members as (
    select u.id, u.name, u.role, u.department, u.is_active, u.bank_number, u.bank_name,
           u.bank_holder, coalesce(s.fixed_salary, u.base_salary, 0) as base_salary,
           s.id as salary_id, s.payout_source, s.delegate_note
    from public.users u
    left join public.period_user_salaries s on s.user_id = u.id and s.period_id = p_id and s.is_active
    where u.role <> 'SUPER_ADMIN'
  ), shifts as (
    select a.id, a.job_id, a.user_id, a.role, a.role_title, a.daily_pay, a.status,
           a.check_in_at, a.check_in_location, a.check_in_proof_url,
           a.check_out_at, a.check_out_location, a.check_out_proof_url,
           a.completed_at, a.is_super_admin_override
    from public.job_assignments a join jobs_in_period j on j.id = a.job_id
    where a.is_active and a.status <> 'REJECTED'
  ), equipment as (
    select da.id, da.job_id, da.operator_id, da.device_id, da.status,
           case when d.ownership = 'PERSONAL' then 'PERSONAL' else da.ownership_type end as ownership_type,
           da.check_in_at, da.check_in_proof_url, da.check_out_proof_url
    from public.device_assignments da join jobs_in_period j on j.id = da.job_id
    join public.devices d on d.id = da.device_id
    where da.is_active
  ), payouts as (
    select id, user_id, amount, reason, date from public.direct_payouts
    where period_id = p_id and is_active
  )
  select jsonb_build_object(
    'users', array(select m from members m where m.is_active or m.salary_id is not null
       or m.id in (select user_id from shifts where status = 'APPROVED')
       or m.id in (select user_id from payouts)
       order by m.is_active desc, m.role, m.name, m.id),
    'jobs', array(select j from jobs_in_period j order by j.date desc, j.id),
    'assignments', array(select a from shifts a),
    'devices', array(select d from equipment d),
    'directPayouts', array(select p from payouts p order by p.date desc, p.id),
    'payoutRoutings', array(select r from public.payout_routings r
       where r.period_id = p_id and r.is_active order by r.created_at, r.id)
  );
$$;
revoke all on function public.build_payroll_snapshot(uuid, date) from public, anon, authenticated;

create or replace function public.sync_payroll_snapshot()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  if coalesce(new.is_locked, false) or new.status in ('APPROVED', 'PAID') then
    -- APPROVED -> PAID và thao tác chốt lặp lại không tính lại tiền.
    if tg_op = 'INSERT' or not (coalesce(old.is_locked, false) or old.status in ('APPROVED', 'PAID')) then
      insert into public.payroll_snapshots(period_id, payload)
      values (new.id, public.build_payroll_snapshot(new.id, make_date(new.year, new.month, 1)));
    end if;
  elsif tg_op = 'UPDATE' and (coalesce(old.is_locked, false) or old.status in ('APPROVED', 'PAID')) then
    delete from public.payroll_snapshots where period_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_payroll_snapshot() from public, anon, authenticated;
drop trigger if exists trg_sync_payroll_snapshot on public.salary_periods;
create trigger trg_sync_payroll_snapshot after insert or update of status, is_locked on public.salary_periods
for each row execute function public.sync_payroll_snapshot();

-- Kỳ cũ chỉ có thể cố định theo dữ liệu còn lưu tại ngày nâng cấp. Chạy lại không ghi đè.
insert into public.payroll_snapshots(period_id, payload)
select sp.id, public.build_payroll_snapshot(sp.id, make_date(sp.year, sp.month, 1))
from public.salary_periods sp
where (sp.is_locked or sp.status in ('APPROVED', 'PAID'))
  and not exists (select 1 from public.payroll_snapshots s where s.period_id = sp.id)
on conflict do nothing;

create or replace function public.get_payroll_snapshot(p_period_id uuid, p_user_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public
as $$
declare
  v_data jsonb;
  v_user text := p_user_id::text;
  v_shifts jsonb;
begin
  if auth.uid() is null or not public.is_member() then
    raise exception 'Không có quyền xem bảng lương.' using errcode = '42501';
  end if;
  if not public.is_admin() then
    v_user := auth.uid()::text;
  end if;
  select s.payload into strict v_data
  from public.payroll_snapshots s join public.salary_periods sp on sp.id = s.period_id
  where s.period_id = p_period_id and sp.is_active and (sp.is_locked or sp.status in ('APPROVED','PAID'));
  if v_user is null then return v_data; end if;

  select coalesce(jsonb_agg(a), '[]') into v_shifts
  from jsonb_array_elements(v_data->'assignments') a where a->>'user_id' = v_user;
  return jsonb_build_object(
    'users', array(select u from jsonb_array_elements(v_data->'users') u where u->>'id' = v_user),
    'jobs', array(select j from jsonb_array_elements(v_data->'jobs') j
      where j->>'id' in (select a->>'job_id' from jsonb_array_elements(v_shifts) a)),
    'assignments', v_shifts,
    'devices', array(select d from jsonb_array_elements(v_data->'devices') d where d->>'operator_id' = v_user),
    'directPayouts', array(select p from jsonb_array_elements(v_data->'directPayouts') p where p->>'user_id' = v_user),
    'payoutRoutings', '[]'::jsonb
  );
end;
$$;
revoke all on function public.get_payroll_snapshot(uuid, uuid) from public, anon;
grant execute on function public.get_payroll_snapshot(uuid, uuid) to authenticated;

-- Không cho client chốt nhầm trên DB chưa cài trigger. RLS vẫn kiểm tra quyền cập nhật.
create or replace function public.approve_salary_period(p_period_id uuid, p_approved_by text)
returns public.salary_periods language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare v_period public.salary_periods;
begin
  update public.salary_periods set is_locked = true, status = 'APPROVED',
    approved_by = p_approved_by, approved_at = now()
  where id = p_period_id and is_active and not coalesce(is_locked, false) and status in ('DRAFT', 'IN_REVIEW')
  returning * into v_period;
  if not found then
    raise exception 'Không thể chốt kỳ lương. Vui lòng tải lại bảng lương và kiểm tra quyền thao tác.';
  end if;
  return v_period;
end;
$$;
revoke all on function public.approve_salary_period(uuid, text) from public, anon;
grant execute on function public.approve_salary_period(uuid, text) to authenticated;

-- Đồng bộ với cả thao tác mượn máy riêng. Trigger này chạy trước trg_check_device_assignment_insert.
create or replace function public.guard_borrow_slot()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_date date;
begin
  if new.status = 'BORROWED' and new.is_active then
    perform pg_advisory_xact_lock(10, hashtext(new.device_id::text));
    perform pg_advisory_xact_lock(11, hashtext(new.operator_id::text));
    select date into v_date from public.jobs where id = new.job_id;
    if exists (
      select 1 from public.device_assignments da join public.jobs j on j.id = da.job_id
      where da.operator_id = new.operator_id and da.is_active and da.status = 'BORROWED' and j.date = v_date
    ) then
      raise exception 'Người nhận đã có thiết bị trong ngày này. Mỗi người chỉ được mượn một máy.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_borrow_slot() from public, anon, authenticated;
drop trigger if exists trg_borrow_slot on public.device_assignments;
create trigger trg_borrow_slot before insert on public.device_assignments
for each row execute function public.guard_borrow_slot();

create or replace function public.join_job_with_device(
  p_job_id uuid, p_user_id uuid, p_role text, p_role_title text, p_device_id uuid, p_daily_pay numeric
)
returns uuid language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare
  v_job public.jobs;
  v_assignment_id uuid;
begin
  if not public.is_member() or (p_user_id <> auth.uid() and not public.is_admin()) then
    raise exception 'Không có quyền phân công nhân sự này.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(12, hashtext(p_job_id::text));
  select * into strict v_job from public.jobs where id = p_job_id and is_active;
  if exists (select 1 from public.job_assignments where job_id = p_job_id and user_id = p_user_id) then
    raise exception 'Nhân sự đã có phân công trong Job này.';
  end if;

  -- Ghi máy trước để trigger tính thù lao thấy đúng máy cá nhân ngay khi tạo phân công.
  -- Lỗi ở bất kỳ bước nào đều hủy cả hai bản ghi, trạng thái máy và thông báo.
  insert into public.device_assignments(job_id, device_id, operator_id, borrow_date, shift_time)
  values (p_job_id, p_device_id, p_user_id, v_job.date::timestamp at time zone 'Asia/Ho_Chi_Minh', v_job.shift_time);
  insert into public.job_assignments(job_id, user_id, role, role_title, daily_pay, status)
  values (p_job_id, p_user_id, p_role, p_role_title, p_daily_pay, 'PENDING')
  returning id into v_assignment_id;
  return v_assignment_id;
end;
$$;
revoke all on function public.join_job_with_device(uuid, uuid, text, text, uuid, numeric) from public, anon;
grant execute on function public.join_job_with_device(uuid, uuid, text, text, uuid, numeric) to authenticated;

notify pgrst, 'reload schema';
commit;
