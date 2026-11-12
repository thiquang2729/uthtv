-- =============================================================================
-- UTH MEDIA - 001_schema.sql
-- Khởi tạo lại TOÀN BỘ cấu trúc bảng.
--
-- ⚠️ CẢNH BÁO: Script này XÓA SẠCH dữ liệu các bảng public bên dưới.
-- Thứ tự chạy: 001_schema.sql → 002_security.sql → 003_seed.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- PHẦN 1: XÓA BẢNG CŨ (CASCADE tự xóa trigger / index / policy liên quan)
-- -----------------------------------------------------------------------------
drop table if exists public.notifications cascade;
drop table if exists public.device_maintenance_logs cascade;
drop table if exists public.job_media_deliverables cascade;
drop table if exists public.audit_logs cascade;
drop table if exists public.device_assignments cascade;
drop table if exists public.devices cascade;
drop table if exists public.device_categories cascade;
drop table if exists public.direct_payouts cascade;
drop table if exists public.job_assignments cascade;
drop table if exists public.jobs cascade;
drop table if exists public.payout_routings cascade;
drop table if exists public.period_user_salaries cascade;
drop table if exists public.salary_periods cascade;
drop table if exists public.specializations cascade;
drop table if exists public.banks cascade;
drop table if exists public.user_sessions cascade;
drop table if exists public.users cascade;
drop table if exists public.campaigns cascade;

-- -----------------------------------------------------------------------------
-- PHẦN 2: EXTENSION & HÀM DÙNG CHUNG
-- -----------------------------------------------------------------------------
create extension if not exists "uuid-ossp" with schema extensions;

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

-- -----------------------------------------------------------------------------
-- PHẦN 3: BẢNG DANH MỤC
-- -----------------------------------------------------------------------------

-- Ngân hàng
create table public.banks (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  short_name text null,
  bin_code text null,
  logo_url text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint banks_pkey primary key (id),
  constraint banks_code_key unique (code)
);
create trigger update_banks_updated_at before update on public.banks
  for each row execute function public.update_updated_at_column();

-- Chuyên môn / bộ phận
create table public.specializations (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  description text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint specializations_pkey primary key (id),
  constraint specializations_code_key unique (code)
);
create trigger update_specializations_updated_at before update on public.specializations
  for each row execute function public.update_updated_at_column();

-- Loại thiết bị
create table public.device_categories (
  id uuid not null default extensions.uuid_generate_v4(),
  code text not null,
  name text not null,
  description text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint device_categories_pkey primary key (id),
  constraint device_categories_code_key unique (code)
);
create trigger update_device_categories_updated_at before update on public.device_categories
  for each row execute function public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- PHẦN 4: BẢNG NGHIỆP VỤ
-- -----------------------------------------------------------------------------

-- Chiến dịch
create table public.campaigns (
  id uuid not null default extensions.uuid_generate_v4(),
  name text not null,
  description text null,
  start_date date null,
  end_date date null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint campaigns_pkey primary key (id)
);
create trigger update_campaigns_updated_at before update on public.campaigns
  for each row execute function public.update_updated_at_column();

-- Người dùng (id = auth.users.id). Mật khẩu do Supabase Auth quản lý, KHÔNG lưu ở đây.
create table public.users (
  id uuid not null,
  name text not null,
  email text not null,
  role text not null default 'EMPLOYEE',
  department text not null default '',
  specialization_id uuid null,
  phone text null,
  avatar_url text null,
  base_salary numeric(15, 2) null default 0,
  bank_id uuid null,
  bank_number text null,
  bank_name text null,
  bank_holder text null,
  bank_qr_code text null,

  -- Phiên đăng nhập duy nhất (1 tài khoản – 1 thiết bị)
  session_token text null,
  device_info text null,
  ip_address text null,
  user_agent text null,
  last_activity timestamptz null default now(),
  session_expires_at timestamptz null,

  is_active boolean not null default true,
  active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint users_pkey primary key (id),
  constraint users_auth_fkey foreign key (id) references auth.users (id) on delete cascade,
  constraint users_email_key unique (email),
  constraint users_session_token_key unique (session_token),
  constraint users_bank_id_fkey foreign key (bank_id) references public.banks (id) on delete set null,
  constraint users_specialization_id_fkey foreign key (specialization_id) references public.specializations (id) on delete set null,
  constraint users_role_check check (role = any (array['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'])),
  constraint users_base_salary_check check (base_salary is null or base_salary >= 0)
);
create trigger update_users_updated_at before update on public.users
  for each row execute function public.update_updated_at_column();

-- Kỳ lương
create table public.salary_periods (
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
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint salary_periods_pkey primary key (id),
  constraint salary_periods_month_year_key unique (month, year),
  constraint salary_periods_month_check check (month between 1 and 12),
  constraint salary_periods_year_check check (year between 2000 and 2100),
  constraint salary_periods_status_check check (status = any (array['DRAFT', 'IN_REVIEW', 'APPROVED', 'PAID']))
);
create trigger update_salary_periods_updated_at before update on public.salary_periods
  for each row execute function public.update_updated_at_column();

-- Lương cố định theo kỳ
create table public.period_user_salaries (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  user_id uuid not null,
  fixed_salary numeric(15, 2) not null default 0,
  payout_source text null default 'Tâm chuyển',
  delegate_note text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint period_user_salaries_pkey primary key (id),
  constraint period_user_salaries_period_id_user_id_key unique (period_id, user_id),
  constraint period_user_salaries_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade,
  constraint period_user_salaries_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint period_user_salaries_fixed_salary_check check (fixed_salary >= 0)
);
create trigger update_period_user_salaries_updated_at before update on public.period_user_salaries
  for each row execute function public.update_updated_at_column();

-- Điều phối nguồn chi trả
create table public.payout_routings (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  source_name text not null,
  total_amount numeric(15, 2) not null default 0,
  delegate_recipient text not null,
  note text null,
  is_completed boolean null default false,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint payout_routings_pkey primary key (id),
  constraint payout_routings_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade
);
create trigger update_payout_routings_updated_at before update on public.payout_routings
  for each row execute function public.update_updated_at_column();

-- Lịch quay / công việc
create table public.jobs (
  id uuid not null default extensions.uuid_generate_v4(),
  date date not null,
  title text not null,
  location text null,
  shift_time text null,
  campaign_id uuid null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint jobs_pkey primary key (id),
  constraint jobs_campaign_id_fkey foreign key (campaign_id) references public.campaigns (id) on delete set null
);
create index idx_jobs_date on public.jobs (date);
create trigger update_jobs_updated_at before update on public.jobs
  for each row execute function public.update_updated_at_column();

-- Phân công nhân sự
create table public.job_assignments (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  user_id uuid not null,
  role text not null,
  role_title text null,
  daily_pay numeric(15, 2) null default 0,
  status text not null default 'APPROVED',
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint job_assignments_pkey primary key (id),
  constraint job_assignments_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint job_assignments_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint job_assignments_status_check check (status = any (array['PENDING', 'APPROVED', 'REJECTED'])),
  constraint job_assignments_daily_pay_check check (daily_pay is null or daily_pay >= 0)
);
create index idx_job_assignments_job on public.job_assignments (job_id);
create index idx_job_assignments_user on public.job_assignments (user_id);
create trigger update_job_assignments_updated_at before update on public.job_assignments
  for each row execute function public.update_updated_at_column();

-- Sản phẩm media bàn giao
create table public.job_media_deliverables (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  title text not null,
  drive_url text not null,
  editor_id uuid null,
  status text not null default 'RAW',
  published_url text null,
  notes text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint job_media_deliverables_pkey primary key (id),
  constraint job_media_deliverables_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint job_media_deliverables_editor_id_fkey foreign key (editor_id) references public.users (id) on delete set null,
  constraint job_media_deliverables_status_check check (status = any (array['RAW', 'EDITING', 'APPROVED', 'PUBLISHED'])),
  constraint job_media_deliverables_drive_url_check check (drive_url ~* '^https?://'),
  constraint job_media_deliverables_published_url_check check (published_url is null or published_url ~* '^https?://')
);
create index idx_job_media_deliverables_job on public.job_media_deliverables (job_id);
create trigger update_job_media_deliverables_updated_at before update on public.job_media_deliverables
  for each row execute function public.update_updated_at_column();

-- Chi trả trực tiếp / thưởng
create table public.direct_payouts (
  id uuid not null default extensions.uuid_generate_v4(),
  period_id uuid not null,
  user_id uuid not null,
  amount numeric(15, 2) not null default 0,
  reason text not null,
  date date not null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  constraint direct_payouts_pkey primary key (id),
  constraint direct_payouts_period_id_fkey foreign key (period_id) references public.salary_periods (id) on delete cascade,
  constraint direct_payouts_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade
);
create index idx_direct_payouts_period_user on public.direct_payouts (period_id, user_id);

-- Thiết bị
create table public.devices (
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
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint devices_pkey primary key (id),
  constraint devices_code_key unique (code),
  constraint devices_category_id_fkey foreign key (category_id) references public.device_categories (id) on delete set null,
  constraint devices_owner_id_fkey foreign key (owner_id) references public.users (id) on delete set null,
  constraint devices_ownership_check check (ownership = any (array['PERSONAL', 'UTH_MEDIA'])),
  constraint devices_status_check check (status = any (array['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED']))
);
create trigger update_devices_updated_at before update on public.devices
  for each row execute function public.update_updated_at_column();

-- Bàn giao thiết bị (1 thiết bị – 1 người phụ trách tại một thời điểm)
create table public.device_assignments (
  id uuid not null default extensions.uuid_generate_v4(),
  job_id uuid not null,
  device_id uuid not null,
  operator_id uuid not null,
  borrow_date timestamptz null default now(),
  return_date timestamptz null,
  shift_time text null,
  status text not null default 'BORROWED',
  handover_note text null,
  return_note text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint device_assignments_pkey primary key (id),
  constraint device_assignments_device_id_fkey foreign key (device_id) references public.devices (id) on delete cascade,
  constraint device_assignments_job_id_fkey foreign key (job_id) references public.jobs (id) on delete cascade,
  constraint device_assignments_operator_id_fkey foreign key (operator_id) references public.users (id) on delete cascade,
  constraint device_assignments_unique_job_device unique (job_id, device_id),
  constraint device_assignments_status_check check (status = any (array['BORROWED', 'RETURNED', 'ISSUE']))
);
-- Chặn tuyệt đối: 1 thiết bị đang mượn thì không ai khác mượn được
create unique index idx_unique_active_device_borrowed
  on public.device_assignments (device_id)
  where (status = 'BORROWED' and is_active = true);
create index idx_device_assignments_operator on public.device_assignments (operator_id);
create trigger update_device_assignments_updated_at before update on public.device_assignments
  for each row execute function public.update_updated_at_column();

-- Nhật ký hỏng hóc / bảo trì thiết bị
create table public.device_maintenance_logs (
  id uuid not null default extensions.uuid_generate_v4(),
  device_id uuid not null,
  reported_by uuid null,
  responsible_user_id uuid null,
  issue_description text not null,
  repair_cost numeric(15, 2) default 0,
  repair_vendor text null,
  status text not null default 'IN_PROGRESS',
  sent_date date null,
  returned_date date null,
  notes text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  updated_at timestamptz null default now(),
  constraint device_maintenance_logs_pkey primary key (id),
  constraint device_maintenance_logs_device_id_fkey foreign key (device_id) references public.devices (id) on delete cascade,
  constraint device_maintenance_logs_reported_by_fkey foreign key (reported_by) references public.users (id) on delete set null,
  constraint device_maintenance_logs_responsible_fkey foreign key (responsible_user_id) references public.users (id) on delete set null,
  constraint device_maintenance_logs_status_check check (status = any (array['IN_PROGRESS', 'FIXED', 'CANT_FIX'])),
  constraint device_maintenance_logs_cost_check check (repair_cost is null or repair_cost >= 0)
);
create index idx_device_maintenance_logs_device on public.device_maintenance_logs (device_id);
create trigger update_device_maintenance_logs_updated_at before update on public.device_maintenance_logs
  for each row execute function public.update_updated_at_column();

-- Thông báo nội bộ
create table public.notifications (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  title text not null,
  content text not null,
  type text not null default 'SYSTEM',
  is_read boolean not null default false,
  action_url text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  constraint notifications_pkey primary key (id),
  constraint notifications_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade,
  constraint notifications_type_check check (type = any (array['JOB_ASSIGNED', 'SALARY', 'DEVICE_ALERT', 'SYSTEM']))
);
create index idx_notifications_user_unread on public.notifications (user_id, is_read);

-- Nhật ký hệ thống (chỉ ghi bằng trigger)
create table public.audit_logs (
  id uuid not null default extensions.uuid_generate_v4(),
  action text not null,
  resource text not null,
  resource_id uuid null,
  user_id uuid null,
  user_name text null,
  details text null,
  is_active boolean not null default true,
  created_at timestamptz null default now(),
  constraint audit_logs_pkey primary key (id),
  constraint audit_logs_user_id_fkey foreign key (user_id) references public.users (id) on delete set null
);
create index idx_audit_logs_created on public.audit_logs (created_at desc);
