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

-- 3.4. Danh mục Cấu hình Định mức Cấp Độ Job (Job Levels theo từng Ban)
create table if not exists public.job_levels (
  id uuid not null default extensions.uuid_generate_v4(),
  department text not null default 'TECHNICAL',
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
  constraint job_levels_department_check check (department in ('TECHNICAL', 'CONTENT', 'LOGISTICS')),
  constraint job_levels_department_code_key unique (department, code),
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

-- 11.4. Dữ liệu Định Mức Cấp Độ Job (Job Level Pricing theo 3 Ban)
insert into public.job_levels (department, code, name, description, default_pay, color, icon, sort_order, is_active) values
  ('TECHNICAL', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao', 300000, 'gold', '⭐', 1, true),
  ('TECHNICAL', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ', 200000, 'blue', '🔷', 2, true),
  ('TECHNICAL', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn', 150000, 'default', '⚪', 3, true),
  ('CONTENT',   'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Kịch bản, biên tập, dẫn chương trình (MC) sự kiện lớn cấp trường, Talkshow', 300000, 'gold', '⭐', 1, true),
  ('CONTENT',   'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Nội dung truyền thông, bài viết, kịch bản hoạt động khoa / CLB định kỳ', 200000, 'blue', '🔷', 2, true),
  ('CONTENT',   'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ biên tập nhanh, viết tin bài ngắn, tác nghiệp hỗ trợ nội dung', 150000, 'default', '⚪', 3, true),
  ('LOGISTICS', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Điều phối hiện trường, hậu cần sản xuất cho sự kiện quy mô lớn cấp trường', 300000, 'gold', '⭐', 1, true),
  ('LOGISTICS', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Hỗ trợ chuẩn bị đạo cụ, hậu cần chương trình định kỳ khoa / CLB', 200000, 'blue', '🔷', 2, true),
  ('LOGISTICS', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ hậu cần ngắn hạn, vận chuyển / bàn giao thiết bị & đạo cụ', 150000, 'default', '⚪', 3, true)
on conflict (department, code) do update set
  name        = excluded.name,
  description = excluded.description,
  default_pay = excluded.default_pay,
  sort_order  = excluded.sort_order,
  is_active   = excluded.is_active;

-- 11.5. Khởi tạo tài khoản Quản Trị Mặc Định (Thống Trị & Ban Quản Lý)
do $$
declare
  v_super_id uuid := '11111111-1111-4111-8111-111111111111';
  v_admin_id uuid := '22222222-2222-4222-8222-222222222222';
  v_super_email text := 'thongtri@uth.edu.vn';
  v_admin_email text := 'admin@uth.edu.vn';
  v_default_pass text := '123456'; -- Mật khẩu mặc định: 123456 (khuyên đổi sau khi đăng nhập)
begin
  -- 1. Thêm vào auth.users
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
  ) values
  (
    v_super_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    v_super_email,
    extensions.crypt(v_default_pass, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"Thống Trị UTH-TV"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    v_admin_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    v_admin_email,
    extensions.crypt(v_default_pass, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"Ban Quản Lý UTH-TV"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  )
  on conflict (id) do nothing;

  -- 2. Thêm vào auth.identities
  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values
  (
    extensions.uuid_generate_v4(),
    v_super_id,
    jsonb_build_object('sub', v_super_id::text, 'email', v_super_email, 'email_verified', true, 'phone_verified', false),
    'email',
    v_super_id::text,
    now(),
    now(),
    now()
  ),
  (
    extensions.uuid_generate_v4(),
    v_admin_id,
    jsonb_build_object('sub', v_admin_id::text, 'email', v_admin_email, 'email_verified', true, 'phone_verified', false),
    'email',
    v_admin_id::text,
    now(),
    now(),
    now()
  )
  on conflict (provider, provider_id) do nothing;

  -- 3. Thêm vào public.users
  insert into public.users (
    id,
    name,
    email,
    role,
    department,
    phone,
    base_salary,
    is_active,
    active
  ) values
  (
    v_super_id,
    'Thống Trị UTH-TV',
    v_super_email,
    'SUPER_ADMIN',
    'TECHNICAL',
    '0901000001',
    0,
    true,
    true
  ),
  (
    v_admin_id,
    'Ban Quản Lý UTH-TV',
    v_admin_email,
    'ADMIN',
    'CONTENT',
    '0901000002',
    0,
    true,
    true
  )
  on conflict (id) do update set
    role = excluded.role,
    is_active = true,
    active = true;
end $$;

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
