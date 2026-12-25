-- ==============================================================================
-- MIGRATION 009: XÓA DỮ LIỆU VẬN HÀNH, KHỞI TẠO NHÂN SỰ & DANH SÁCH THIẾT BỊ
-- Mục đích:
--   1. Xóa sạch toàn bộ dữ liệu vận hành & tài khoản cũ (giữ lại danh mục nền:
--      banks, specializations, device_categories, job_levels).
--   2. Bổ sung danh mục thiết bị OTHER_TECH (Thiết Bị Công Nghệ Khác).
--   3. Khởi tạo 56 tài khoản (mật khẩu mặc định: 12345678):
--      - 1 SUPER_ADMIN: superadmin@ut.edu.vn
--      - 3 ADMIN: Nguyễn Thị Hồng Ngọc (Biên tập), Đỗ Thị Thanh Tâm (Hậu cần), Trịnh Đình Tuyến (Kỹ thuật)
--      - 52 EMPLOYEE (CTV/nhân sự theo 3 Ban; bỏ qua Nguyễn An Nguyên do không có email)
--   4. Thêm đầy đủ danh sách 73 thiết bị (53 Thiết bị quay chụp + 20 Thiết bị công nghệ khác).
-- ==============================================================================

begin;

-- ------------------------------------------------------------------------------
-- 1. XÓA SẠCH DỮ LIỆU VẬN HÀNH (GIỮ LẠI DANH MỤC NỀN)
-- Dùng TRUNCATE ... CASCADE để không kích hoạt trigger chặn xóa Job hoàn thành
-- và không sinh bản ghi rác trong audit_logs.
-- ------------------------------------------------------------------------------
do $$
declare
  v_tables text[] := array[
    'system_announcement_reads',
    'system_announcements',
    'user_feedbacks',
    'monthly_top_quotes',
    'audit_logs',
    'notifications',
    'direct_payouts',
    'payout_routings',
    'period_user_salaries',
    'salary_periods',
    'device_maintenance_logs',
    'device_assignments',
    'devices',
    'job_media_deliverables',
    'job_assignments',
    'jobs',
    'campaigns',
    'users'
  ];
  v_existing text[];
  v_tbl text;
begin
  v_existing := array[]::text[];
  foreach v_tbl in array v_tables loop
    if to_regclass(format('public.%I', v_tbl)) is not null then
      v_existing := array_append(v_existing, format('public.%I', v_tbl));
    end if;
  end loop;

  if array_length(v_existing, 1) > 0 then
    execute 'truncate table ' || array_to_string(v_existing, ', ') || ' restart identity cascade';
  end if;
end $$;

-- Xóa sạch tài khoản, phiên đăng nhập và định danh cũ trong Supabase Auth
do $$
begin
  if to_regclass('auth.mfa_amr_claims') is not null then
    delete from auth.mfa_amr_claims;
  end if;
  if to_regclass('auth.mfa_challenges') is not null then
    delete from auth.mfa_challenges;
  end if;
  if to_regclass('auth.mfa_factors') is not null then
    delete from auth.mfa_factors;
  end if;
  if to_regclass('auth.one_time_tokens') is not null then
    delete from auth.one_time_tokens;
  end if;
  if to_regclass('auth.refresh_tokens') is not null then
    delete from auth.refresh_tokens;
  end if;
  if to_regclass('auth.sessions') is not null then
    delete from auth.sessions;
  end if;
  if to_regclass('auth.identities') is not null then
    delete from auth.identities;
  end if;
  if to_regclass('auth.users') is not null then
    delete from auth.users;
  end if;
end $$;

-- ------------------------------------------------------------------------------
-- 2. ĐẢM BẢO DANH MỤC THIẾT BỊ (BỔ SUNG NHÓM THIẾT BỊ CÔNG NGHỆ KHÁC)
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
-- 3. KHỞI TẠO TÀI KHOẢN BAN ĐẦU & DANH SÁCH 55 NHÂN SỰ (MẬT KHẨU: 12345678)
--   - 1 SUPER_ADMIN: superadmin@ut.edu.vn
--   - 3 ADMIN: Nguyễn Thị Hồng Ngọc (CONTENT), Đỗ Thị Thanh Tâm (LOGISTICS), Trịnh Đình Tuyến (TECHNICAL)
--   - 52 EMPLOYEE: must_complete_onboarding = true
-- ------------------------------------------------------------------------------
do $$
declare
  v_default_pass text := '12345678';
  v_rec record;
  v_uid uuid;
begin
  for v_rec in
    select *
    from (
      values
        -- SUPER ADMIN
        ('11111111-1111-4111-8111-111111111111'::uuid, 'Super Admin UTH-TV',       'superadmin@ut.edu.vn',               'SUPER_ADMIN', 'TECHNICAL', false),

        -- BAN BIÊN TẬP (CONTENT: 16 — 1 ADMIN, 15 EMPLOYEE)
        (null::uuid, 'Nguyễn Thị Hồng Ngọc',      'hongngocav2002@gmail.com',           'ADMIN',       'CONTENT',   false),
        (null::uuid, 'Nguyễn Ngọc Huyền',         'nguyenhuyen971102@gmail.com',        'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Dương Thị Mỹ Trân',         'duongtmytran@gmail.com',             'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Nguyễn Nhật Thi',           'nguyennhatthi121204@gmail.com',      'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Nguyễn Hương Lam',          '22h1310224@ut.edu.vn',               'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Võ Thế Diễn',               'dienvt9188@ut.edu.vn',               'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Lâm Như Huỳnh',             'huynhh.1109@gmail.com',              'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Lê Nguyễn Mai Lê',          'ktmaile1304@gmail.com',              'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Lê Quỳnh Như',              'nhulequynh197@gmail.com',            'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Đinh Phạm Thị Mỹ Phụng',    'phungdptm3667@ut.edu.vn',            'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Trần Cảnh Huy',             'canhhuytran14012007@gmail.com',      'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Nguyễn Thị Thu Thảo',       'thuthao26012601@gmail.com',          'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Đinh Thị Huyền My',         'mymycutesieucapvodich@gmail.com',    'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Hà Quỳnh Trâm',             'haquynhtram10x@gmail.com',           'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Nguyễn Ngọc Hạnh',          'ngochanhnguyen2005@gmail.com',       'EMPLOYEE',    'CONTENT',   true),
        (null::uuid, 'Nguyễn Khôi Nguyên',        'nguyenkhoinguyen401202007@gmail.com','EMPLOYEE',    'CONTENT',   true),

        -- BAN HẬU CẦN (LOGISTICS: 14 — 1 ADMIN, 13 EMPLOYEE)
        (null::uuid, 'Đỗ Thị Thanh Tâm',          'thanhtamh0106@gmail.com',            'ADMIN',       'LOGISTICS', false),
        (null::uuid, 'Nguyễn Vũ Hoài Phong',      'nguyenphong170805@icloud.com',       'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Đậu Thanh Trúc',            'thanhtrucdau1207@gmail.com',         'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Nguyễn Ngọc Hoàng Vũ',      '2251220074@ut.edu.vn',               'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Phạm Lê Thuỷ Tiên',         'tienplt1689@ut.edu.vn',              'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Lê Tường Vy',               'levy19082007@gmail.com',             'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Nguyễn Phúc Thiên Ân',      'nguyenphucthienan28@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Phạm Gia Hiếu',             'pghieu123@gmail.com',                'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Đặng Vương Thuỳ',           'thuydv772829@ut.edu.vn',             'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Nguyễn Thế Huy Hoàng',      'hoanghuynguyenthe98@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Lê Khắc Chiến',             'chienle2203@gmail.com',              'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Nguyễn Đình Quang Minh',    'minhmkqn78@gmail.com',               'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Đinh Thị Thanh Thảo',       'nguyenthaoo02012007@gmail.com',      'EMPLOYEE',    'LOGISTICS', true),
        (null::uuid, 'Nguyễn Phạm Thảo Trang',    'thaotrang253brvt@gmail.com',         'EMPLOYEE',    'LOGISTICS', true),

        -- BAN KỸ THUẬT (TECHNICAL: 25 — 1 ADMIN, 24 EMPLOYEE)
        (null::uuid, 'Nguyễn Thiện Nhân',         'dragondnhan@gmail.com',              'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Lê Minh Thuận',             'leminhthuan.2004vta@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trịnh Đình Tuyến',          'trinhtuyen395@gmail.com',            'ADMIN',       'TECHNICAL', false),
        (null::uuid, 'Trần Vũ Trung Nguyên',      'nguyentran204n@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Lê Quang Thi',              'thiquang2729@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Hồng Phan Gia Bảo',         'baopink123123@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Đào Văn Sang',              'chippmunkk199@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trần Đăng Khoa',            'dangkhoatran669@gmail.com',          'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Việt Linh',          'linhnv3192@ut.edu.vn',               'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Lê Dương Quỳnh Như',        'nhuldq3996@ut.edu.vn',               'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trần Minh Chiến',           'minhchientran2806@gmail.com',        'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Quốc Huy',           'nguyenquochuy.nqh06@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Lê Nguyễn Thanh Duy',       'thanhduy7153@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trương Quang Phú',          'truongquangphu1352006@gmail.com',    'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Duy Sơn',            'nguyenduyson2312006@gmail.com',      'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Cao Kỳ Duyên',              'caokyduyen1608@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Lê Hoàng Nam',       'nl.hoangnam.2007lk@gmail.com',       'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Văn Thụy Xuân Kha',         'xuankha170108@gmail.com',            'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Lê Hải Long',        'long.nguyenle239@gmail.com',         'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Dương Nguyễn Hồng Phúc',    'hongphuc24112k7@gmail.com',          'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Đăng Phi',           'pipi20072014@gmail.com',             'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Nguyễn Trần Nhật Nam',      'nguyentrannhatnam034@gmail.com',     'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trần Nhật Huy',             'huytran.180508@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Trần Kim Quỳnh',            'shkimquynh0911@gmail.com',           'EMPLOYEE',    'TECHNICAL', true),
        (null::uuid, 'Bùi Ngọc Bích Trâm',        'tram1803.2008@gmail.com',            'EMPLOYEE',    'TECHNICAL', true)
    ) as t(fixed_id, full_name, email, app_role, dept, must_onboard)
  loop
    v_uid := coalesce(v_rec.fixed_id, extensions.uuid_generate_v4());

    -- 3.1. Thêm vào auth.users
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
      lower(trim(v_rec.email)),
      extensions.crypt(v_default_pass, extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('name', trim(v_rec.full_name)),
      now(),
      now(),
      '', '', '', ''
    );

    -- 3.2. Thêm vào auth.identities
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
        'email', lower(trim(v_rec.email)),
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      v_uid::text,
      now(),
      now(),
      now()
    );

    -- 3.3. Thêm vào public.users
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
      trim(v_rec.full_name),
      lower(trim(v_rec.email)),
      v_rec.app_role,
      v_rec.dept,
      0,
      v_rec.must_onboard,
      true,
      true
    );
  end loop;
end $$;

-- ------------------------------------------------------------------------------
-- 4. THÊM DANH SÁCH THIẾT BỊ KHO UTH-TV (73 THIẾT BỊ)
--   - Nhóm 1: THIẾT BỊ QUAY CHỤP (53 thiết bị)
--   - Nhóm 2: THIẾT BỊ CÔNG NGHỆ KHÁC (20 thiết bị)
-- ------------------------------------------------------------------------------
with seed_devices(code, name, category, specs, notes) as (
  values
    -- =========================================================================
    -- NHÓM 1: THIẾT BỊ QUAY CHỤP
    -- =========================================================================
    -- Máy ảnh / Máy quay (CAMERA: 7)
    ('CAM-01', 'Body máy ảnh Canon RP',                         'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-02', 'Body máy ảnh Canon 80D',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-03', 'Body máy ảnh Sony a72',                         'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-04', 'Panasonic CX350',                               'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-05', 'Panasonic HC-X2000 #01',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-06', 'Panasonic HC-X2000 #02',                        'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('CAM-07', 'Sony HXR-MC2500',                               'CAMERA',     'Thiết bị quay chụp - Kho UTH-TV', null),

    -- Ống kính (LENS: 3)
    ('LEN-01', 'Lens máy ảnh Canon EF 24-105mm f/4L IS II USM', 'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LEN-02', 'Lens máy ảnh Canon EF-S 18-135mm',              'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LEN-03', 'Lens máy ảnh Sony 24-70mm',                     'LENS',       'Thiết bị quay chụp - Kho UTH-TV', null),

    -- Gimbal & Chân máy (GIMBAL: 4)
    ('GIM-01', 'Gimbal ronin SC',                               'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('GIM-02', 'Chân máy BENRO',                                'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('GIM-03', 'Chân máy nhựa #01',                             'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),
    ('GIM-04', 'Chân máy nhựa #02',                             'GIMBAL',     'Thiết bị quay chụp - Kho UTH-TV', null),

    -- Đèn, Softbox & Chân đèn (LIGHT: 20)
    ('LED-01', 'Đèn Godox MS300',                               'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-02', 'Đèn Godox Q5600II',                             'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-03', 'Đèn Youngnou #01',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-04', 'Đèn Youngnou #02',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-05', 'Đèn Youngnou #03',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-06', 'Đèn Youngnou #04',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-07', 'Đèn Youngnou #05',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-08', 'Đèn Youngnou #06',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-09', 'Đèn Youngnou #07',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-10', 'Đèn Youngnou #08',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-11', 'Đèn Youngnou #09',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-12', 'Đèn Youngnou #10',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-13', 'Đèn Youngnou #11',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-14', 'Đèn Youngnou #12',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-15', 'Đèn công tắc trắng vàng #01',                   'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-16', 'Đèn công tắc trắng vàng #02',                   'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-17', 'Softbox vuông',                                 'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-18', 'Softbox bát giác',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-19', 'Chân đèn lớn #01',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('LED-20', 'Chân đèn lớn #02',                              'LIGHT',      'Thiết bị quay chụp - Kho UTH-TV', null),

    -- Thu âm / Micro (AUDIO: 6)
    ('MIC-01', 'DJI mic 1 #01',                                 'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('MIC-02', 'DJI mic 1 #02',                                 'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('MIC-03', 'Mic Boya',                                      'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('MIC-04', 'Mic Gocheck',                                   'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('MIC-05', 'Mic Bump Deity',                                'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),
    ('MIC-06', 'Mic AUDIX',                                     'AUDIO',      'Thiết bị quay chụp - Kho UTH-TV', null),

    -- Thẻ nhớ & Pin (ACCESSORY: 13)
    ('ACC-01', 'Thẻ nhớ sandick 64gb 200mb/s #01',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-02', 'Thẻ nhớ sandick 64gb 200mb/s #02',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-03', 'Thẻ nhớ sandick 64gb 200mb/s #03',              'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-04', 'Pin Panasonic #01',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-05', 'Pin Panasonic #02',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-06', 'Pin Panasonic #03',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-07', 'Pin Panasonic #04',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-08', 'Pin LP-E6 #01',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-09', 'Pin LP-E6 #02',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-10', 'Pin LP-E6 #03',                                 'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-11', 'Pin LP-E17 #01',                                'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-12', 'Pin LP-E17 #02',                                'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', null),
    ('ACC-13', 'Pin đèn (1 thùng)',                             'ACCESSORY',  'Thiết bị quay chụp - Kho UTH-TV', 'Đơn vị: 1 thùng'),

    -- =========================================================================
    -- NHÓM 2: THIẾT BỊ CÔNG NGHỆ KHÁC (OTHER_TECH: 20)
    -- =========================================================================
    ('TEC-01', 'Soundcard Focusrite 2i2',                       'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-02', 'Mixer Alien&Heart',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-03', 'Tủ chống ẩm máy ảnh',                           'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-04', 'Máy nhắc chữ',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-05', 'Bộ đàm #01',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-06', 'Bộ đàm #02',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-07', 'Bộ đàm #03',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-08', 'Bộ đàm #04',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-09', 'Bộ đàm #05',                                    'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-10', 'Loa DAS AUDIO (1 cặp)',                         'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', 'Đơn vị: 1 cặp'),
    ('TEC-11', 'Màn hình DELL #01',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-12', 'Màn hình DELL #02',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-13', 'Màn hình DELL #03',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-14', 'Màn hình DELL #04',                             'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-15', 'Thùng PC #01',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-16', 'Thùng PC #02',                                  'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-17', 'Laptop HP envy 360',                            'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-18', 'Bộ lưu điện',                                   'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-19', 'Switch Linksys',                                'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null),
    ('TEC-20', 'Cisco',                                         'OTHER_TECH', 'Thiết bị công nghệ khác - Kho UTH-TV', null)
)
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
)
select
  sd.code,
  sd.name,
  sd.category,
  dc.id,
  'UTH_MEDIA',
  'AVAILABLE',
  sd.specs,
  sd.notes,
  true
from seed_devices sd
left join public.device_categories dc on dc.code = sd.category
on conflict (code) do update set
  name        = excluded.name,
  category    = excluded.category,
  category_id = excluded.category_id,
  ownership   = excluded.ownership,
  status      = excluded.status,
  specs       = excluded.specs,
  notes       = excluded.notes,
  is_active   = true;

-- ------------------------------------------------------------------------------
-- 5. LÀM SẠCH AUDIT_LOGS PHÁT SINH TRONG QUÁ TRÌNH SEED BAN ĐẦU
-- ------------------------------------------------------------------------------
truncate table public.audit_logs restart identity;

commit;

notify pgrst, 'reload schema';
