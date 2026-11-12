-- =============================================================================
-- UTH MEDIA - 006_fix_create_user.sql
-- Khắc phục lỗi 400 (Bad Request) khi Thêm Nhân Viên Mới:
--   Nguyên nhân: Edge Function `create-user` đang deploy trên Supabase gửi cột
--   `active: true`, trong khi bảng `public.users` mới chỉ có cột `is_active`,
--   dẫn đến lỗi: "Could not find the 'active' column of 'users' in the schema cache".
--
--   Giải pháp kép:
--   1. Bổ sung cột `active` vào `public.users` và đồng bộ tự động `active <-> is_active`
--      để Edge Function `create-user` hoạt động ngay lập tức.
--   2. Tạo thêm hàm RPC `public.admin_create_user(...)` (SECURITY DEFINER) tạo trực tiếp
--      tài khoản trên `auth.users`, `auth.identities` và `public.users` không phụ thuộc
--      vào Edge Function.
-- =============================================================================

create extension if not exists "pgcrypto" with schema extensions;

-- 1. Thêm cột tương thích `active` cho bảng `public.users`
alter table public.users
  add column if not exists active boolean not null default true;

update public.users
set active = is_active
where active is distinct from is_active;

-- 2. Đồng bộ tự động giữa `active` và `is_active` trong trigger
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
    new.specialization_id := (select s.id from public.specializations s where s.code = new.department limit 1);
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

-- 3. Bổ sung policy insert cho Admin trên bảng public.users
drop policy if exists users_insert on public.users;
create policy users_insert on public.users for insert to authenticated
  with check (public.is_admin());

-- 4. Tạo hàm RPC `admin_create_user` tạo trực tiếp tài khoản Auth + hồ sơ nhân sự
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
  p_bank_holder text default null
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

  -- Tạo tài khoản trên bảng auth.users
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
    v_new_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    v_clean_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', v_clean_name),
    now(),
    now(),
    '', '', '', ''
  );

  -- Tạo liên kết định danh trên bảng auth.identities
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
    v_new_id,
    jsonb_build_object(
      'sub', v_new_id::text,
      'email', v_clean_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    v_new_id::text,
    now(),
    now(),
    now()
  );

  -- Tạo hồ sơ trên bảng public.users
  insert into public.users (
    id,
    name,
    email,
    role,
    department,
    phone,
    base_salary,
    bank_name,
    bank_number,
    bank_holder,
    is_active,
    active
  ) values (
    v_new_id,
    v_clean_name,
    v_clean_email,
    v_role,
    coalesce(nullif(trim(p_department), ''), 'TECHNICAL'),
    nullif(trim(coalesce(p_phone, '')), ''),
    case when v_role = 'SUPER_ADMIN' then 0 else greatest(0, coalesce(p_base_salary, 0)) end,
    nullif(trim(coalesce(p_bank_name, '')), ''),
    nullif(trim(coalesce(p_bank_number, '')), ''),
    nullif(trim(coalesce(p_bank_holder, '')), ''),
    true,
    true
  )
  returning * into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_create_user(text, text, text, text, text, text, numeric, text, text, text) from public, anon;
grant execute on function public.admin_create_user(text, text, text, text, text, text, numeric, text, text, text) to authenticated;

-- Làm mới bộ nhớ đệm schema của PostgREST để nhận diện cột `active` và hàm `admin_create_user` ngay lập tức
notify pgrst, 'reload schema';
