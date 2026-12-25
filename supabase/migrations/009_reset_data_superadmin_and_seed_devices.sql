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

commit;

notify pgrst, 'reload schema';
