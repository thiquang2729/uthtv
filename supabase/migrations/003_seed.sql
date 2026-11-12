-- =============================================================================
-- UTH MEDIA - 003_seed.sql
-- Dữ liệu danh mục mặc định: Ngân hàng, Chuyên môn, Loại thiết bị.
-- Có thể chạy lại nhiều lần (ON CONFLICT DO UPDATE).
-- =============================================================================

insert into public.banks (code, short_name, name, bin_code, is_active) values
  ('VCB',   'Vietcombank',        'Ngân hàng TMCP Ngoại thương Việt Nam',                 '970436', true),
  ('TCB',   'Techcombank',        'Ngân hàng TMCP Kỹ Thương Việt Nam',                    '970407', true),
  ('BIDV',  'BIDV',               'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',         '970418', true),
  ('VTB',   'VietinBank',         'Ngân hàng TMCP Công Thương Việt Nam',                  '970415', true),
  ('ACB',   'ACB',                'Ngân hàng TMCP Á Châu',                                '970416', true),
  ('MB',    'MB Bank',            'Ngân hàng TMCP Quân Đội',                              '970422', true),
  ('TPB',   'TPBank',             'Ngân hàng TMCP Tiên Phong',                            '970423', true),
  ('VPB',   'VPBank',             'Ngân hàng TMCP Việt Nam Thịnh Vượng',                  '970432', true),
  ('SHB',   'SHB',                'Ngân hàng TMCP Sài Gòn - Hà Nội',                      '970443', true),
  ('STB',   'Sacombank',          'Ngân hàng TMCP Sài Gòn Thương Tín',                    '970403', true),
  ('SCB',   'SCB',                'Ngân hàng TMCP Sài Gòn',                               '970429', true),
  ('MSB',   'MSB',                'Ngân hàng TMCP Hàng Hải Việt Nam',                     '970426', true),
  ('VIB',   'VIB',                'Ngân hàng TMCP Quốc Tế Việt Nam',                      '970441', true),
  ('OCB',   'OCB',                'Ngân hàng TMCP Phương Đông',                           '970448', true),
  ('ABB',   'ABBank',             'Ngân hàng TMCP An Bình',                               '970425', true),
  ('SEA',   'SeABank',            'Ngân hàng TMCP Đông Nam Á',                            '970440', true),
  ('EIB',   'Eximbank',           'Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam',               '970431', true),
  ('NAB',   'Nam A Bank',         'Ngân hàng TMCP Nam Á',                                 '970428', true),
  ('LPB',   'LPBank',             'Ngân hàng TMCP Lộc Phát Việt Nam',                     '970449', true),
  ('VBARD', 'Agribank',           'Ngân hàng Nông nghiệp và Phát triển Nông thôn VN',     '970405', true)
on conflict (code) do update set
  short_name = excluded.short_name,
  name       = excluded.name,
  bin_code   = excluded.bin_code,
  is_active  = excluded.is_active;

insert into public.specializations (code, name, description, is_active) values
  ('TECHNICAL', 'Kỹ Thuật / Quay Dựng', 'Vận hành máy quay, thiết bị kỹ thuật, dựng video, livestream', true),
  ('CONTENT',   'Biên Tập / Content',   'Lên kịch bản, biên tập nội dung, phóng sự',                    true),
  ('MC',        'Dẫn Chương Trình',     'Dẫn chương trình, MC hiện trường, voice talent',               true),
  ('DESIGN',    'Thiết Kế Ấn Phẩm',     'Thiết kế đồ họa, poster, banner, thumbnail',                   true),
  ('LOGISTICS', 'Hậu Cần / Sản Xuất',   'Quản lý đạo cụ, hậu cần trường quay, điều phối hiện trường',   true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  is_active   = excluded.is_active;

insert into public.device_categories (code, name, description, is_active) values
  ('CAMERA',    'Máy Ảnh / Camera',          'Body máy quay, máy ảnh DSLR, Mirrorless, Cinema',           true),
  ('LENS',      'Ống Kính (Lens)',           'Các loại ống kính zoom, fix/prime, góc rộng, tele',         true),
  ('LIGHT',     'Đèn Quay Phim / Studio',    'Hệ thống đèn LED, spotlight, softbox, chân đèn',            true),
  ('AUDIO',     'Thu Âm / Micro',            'Mic cài áo không dây, mic phỏng vấn, máy ghi âm recorder',  true),
  ('GIMBAL',    'Gimbal / Chân Máy',         'Thiết bị chống rung cầm tay, tripod, monopod',              true),
  ('ACCESSORY', 'Phụ Kiện Khác',             'Pin, sạc, thẻ nhớ, dây cáp HDMI, monitor rời',              true)
on conflict (code) do update set
  name        = excluded.name,
  description = excluded.description,
  is_active   = excluded.is_active;
