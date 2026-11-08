-- ========================================
-- SCRIPT RESET MẬT KHẨU ADMIN
-- ========================================
-- Chạy script này trong Supabase SQL Editor
-- Dashboard → SQL Editor → New Query → Paste & Run

-- Enable pgcrypto extension (nếu chưa có)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ========================================
-- OPTION 1: Reset mật khẩu admin@uth.edu.vn
-- Password mới: admin123
-- ========================================

UPDATE auth.users 
SET 
  encrypted_password = crypt('admin123', gen_salt('bf')),
  updated_at = now(),
  email_confirmed_at = now()  -- Ensure email is confirmed
WHERE email = 'admin@uth.edu.vn';

-- Kiểm tra kết quả
SELECT 
  id, 
  email, 
  email_confirmed_at,
  created_at,
  updated_at
FROM auth.users 
WHERE email = 'admin@uth.edu.vn';

-- ========================================
-- OPTION 2: Reset mật khẩu phuocanh@uth.edu.vn
-- Password mới: admin123
-- ========================================

-- Uncomment (bỏ -- ở đầu dòng) nếu muốn reset cả tài khoản này
-- UPDATE auth.users 
-- SET 
--   encrypted_password = crypt('admin123', gen_salt('bf')),
--   updated_at = now(),
--   email_confirmed_at = now()
-- WHERE email = 'phuocanh@uth.edu.vn';

-- ========================================
-- OPTION 3: Đặt mật khẩu tùy chỉnh
-- ========================================

-- Thay 'YOUR_NEW_PASSWORD' bằng mật khẩu bạn muốn
-- UPDATE auth.users 
-- SET 
--   encrypted_password = crypt('YOUR_NEW_PASSWORD', gen_salt('bf')),
--   updated_at = now()
-- WHERE email = 'admin@uth.edu.vn';

-- ========================================
-- SAU KHI RESET THÀNH CÔNG
-- ========================================
-- 1. Đăng nhập với:
--    Email: admin@uth.edu.vn
--    Password: admin123
--
-- 2. Ngay lập tức vào Employee Portal → Click "Đổi MK"
--    để đổi sang mật khẩu mạnh hơn
--
-- 3. Không chia sẻ mật khẩu mặc định này
-- ========================================
