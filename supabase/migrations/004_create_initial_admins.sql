create extension if not exists "pgcrypto" with schema extensions;

do $$
declare
  v_super_id uuid := '11111111-1111-4111-8111-111111111111';
  v_admin_id uuid := '22222222-2222-4222-8222-222222222222';
  v_super_email text := 'thongtri@uth.edu.vn';
  v_admin_email text := 'admin@uth.edu.vn';
  -- Lưu ý: Thay mật khẩu thực tế khi chạy trực tiếp trên Supabase SQL Editor (không commit mật khẩu thật lên Git)
  v_super_pass  text := 'CHANGE_ME_SUPER_ADMIN_PASSWORD';
  v_admin_pass  text := 'CHANGE_ME_ADMIN_PASSWORD';
begin
  delete from public.users where email in (v_super_email, v_admin_email);
  delete from auth.identities where user_id in (
    select id from auth.users where email in (v_super_email, v_admin_email)
  );
  delete from auth.users where email in (v_super_email, v_admin_email) or id in (v_super_id, v_admin_id);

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
    extensions.crypt(v_super_pass, extensions.gen_salt('bf')),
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
    extensions.crypt(v_admin_pass, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"Ban Quản Lý UTH-TV"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  );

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
  );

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
    is_active
  ) values
  (
    v_super_id,
    'Thống Trị UTH-TV',
    v_super_email,
    'SUPER_ADMIN',
    'TECHNICAL',
    '0901000001',
    0,
    null,
    null,
    null,
    true
  ),
  (
    v_admin_id,
    'Ban Quản Lý UTH-TV',
    v_admin_email,
    'ADMIN',
    'CONTENT',
    '0901000002',
    8000000,
    'MB',
    '9876543210',
    'BAN QUAN LY UTH TV',
    true
  );
end $$;
