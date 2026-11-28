-- =============================================================================
-- Migration 007: Thêm Link Zalo cá nhân & Bắt buộc hoàn thiện hồ sơ lần đầu cho CTV mới
-- - Các tài khoản cũ giữ nguyên must_complete_onboarding = false (không bị chặn)
-- - Tài khoản EMPLOYEE tạo mới từ nay mặc định must_complete_onboarding = true
-- - Cập nhật get_user_directory() để mọi nhân sự xem được nút Zalo trong Danh bạ
-- =============================================================================

alter table public.users
  add column if not exists zalo_url text,
  add column if not exists must_complete_onboarding boolean not null default false;

-- Cập nhật RPC get_user_directory để trả thêm email & zalo_url cho danh bạ nhân sự
drop function if exists public.get_user_directory();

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

revoke execute on function public.get_user_directory() from public, anon;
grant execute on function public.get_user_directory() to authenticated;

-- Cập nhật RPC admin_create_user để đánh dấu must_complete_onboarding = true cho EMPLOYEE mới
drop function if exists public.admin_create_user(
  text, text, text, text, text, text, numeric, text, text, text
);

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

-- Làm mới bộ nhớ đệm schema của PostgREST ngay lập tức
notify pgrst, 'reload schema';
