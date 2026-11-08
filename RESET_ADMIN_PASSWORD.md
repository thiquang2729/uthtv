# Hướng Dẫn Reset Mật Khẩu Admin

## Tình Huống: Quên Mật Khẩu Admin

Khi quên mật khẩu admin, bạn có 2 cách để reset:

---

## ✅ CÁCH 1: Reset qua Supabase Dashboard (KHUYẾN NGHỊ)

### Bước 1: Đăng nhập Supabase
1. Truy cập: https://app.supabase.com
2. Đăng nhập vào project của bạn

### Bước 2: Mở SQL Editor
1. Sidebar trái → Click **SQL Editor**
2. Click **New Query**

### Bước 3: Chạy SQL Reset Password

#### Option A: Reset với mật khẩu mới là `admin123`
```sql
-- Get admin user ID first
SELECT id, email, name FROM auth.users WHERE email = 'admin@uth.edu.vn';

-- Reset password to 'admin123'
UPDATE auth.users 
SET 
  encrypted_password = crypt('admin123', gen_salt('bf')),
  updated_at = now()
WHERE email = 'admin@uth.edu.vn';
```

#### Option B: Reset với mật khẩu tùy chỉnh
```sql
-- Thay 'YOUR_NEW_PASSWORD' bằng mật khẩu bạn muốn
UPDATE auth.users 
SET 
  encrypted_password = crypt('YOUR_NEW_PASSWORD', gen_salt('bf')),
  updated_at = now()
WHERE email = 'admin@uth.edu.vn';
```

### Bước 4: Kiểm Tra
1. Mở app của bạn
2. Đăng nhập với:
   - Email: `admin@uth.edu.vn`
   - Password: `admin123` (hoặc mật khẩu bạn vừa đặt)

---

## 🔧 CÁCH 2: Reset qua Supabase Auth Dashboard

### Bước 1: Mở Authentication
1. Sidebar trái → Click **Authentication**
2. Click tab **Users**

### Bước 2: Tìm User Admin
1. Tìm user có email `admin@uth.edu.vn`
2. Click vào user đó

### Bước 3: Send Password Reset Email
1. Click nút **Send password reset email**
2. Hoặc click **⋮** (3 dots) → **Reset password**
3. Supabase sẽ gửi email reset password đến `admin@uth.edu.vn`

**LƯU Ý**: Cách này chỉ hoạt động nếu:
- Email `admin@uth.edu.vn` là email thật và bạn có quyền truy cập
- SMTP email đã được cấu hình trong Supabase

---

## 🆘 CÁCH 3: Tạo Admin Mới (Nếu không làm được 2 cách trên)

### Nếu không thể reset, tạo admin mới:

```sql
-- 1. Tạo auth user mới
INSERT INTO auth.users (
  instance_id,
  id,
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
  recovery_token
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'newadmin@uth.edu.vn',
  crypt('admin123', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(),
  now(),
  '',
  ''
);

-- 2. Tạo profile user trong bảng users
INSERT INTO public.users (
  id,
  name,
  email,
  role,
  department,
  base_salary,
  active
)
SELECT 
  id,
  'New Admin',
  'newadmin@uth.edu.vn',
  'ADMIN',
  'TECHNICAL',
  8000000,
  true
FROM auth.users
WHERE email = 'newadmin@uth.edu.vn';
```

Sau đó đăng nhập với:
- Email: `newadmin@uth.edu.vn`
- Password: `admin123`

---

## 📝 Các Email Admin Mặc Định

Theo schema hiện tại, các email admin có thể có:
- `admin@uth.edu.vn` (Admin chính)
- `phuocanh@uth.edu.vn` (Team Lead)

Thử reset cả 2 email nếu không chắc:

```sql
-- Reset password cho tất cả admin users
UPDATE auth.users 
SET 
  encrypted_password = crypt('admin123', gen_salt('bf')),
  updated_at = now()
WHERE email IN ('admin@uth.edu.vn', 'phuocanh@uth.edu.vn');
```

---

## ⚠️ Lưu Ý Bảo Mật

1. **Đổi mật khẩu ngay sau khi reset**: 
   - Đăng nhập → Employee Portal → Click nút "Đổi MK"
   - Đặt mật khẩu mới mạnh hơn

2. **Không chia sẻ mật khẩu mặc định**:
   - `admin123` chỉ dùng tạm thời
   - Nên đổi thành mật khẩu phức tạp hơn

3. **Password Requirements**:
   - Tối thiểu 6 ký tự (recommendation: 8+ ký tự)
   - Nên có chữ hoa, chữ thường, số, ký tự đặc biệt

---

## 🔍 Troubleshooting

### Lỗi: "crypt function not found"
```sql
-- Enable pgcrypto extension
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

### Lỗi: "user not found in auth.users"
User chưa tồn tại trong Supabase Auth, dùng Cách 3 để tạo mới.

### Lỗi: "password still not working after reset"
1. Clear browser cache và localStorage
2. Try incognito/private mode
3. Check lại email đúng chưa

---

## 📞 Contact

Nếu vẫn không giải quyết được, liên hệ:
- Supabase Support: https://supabase.com/support
- Check Supabase logs trong Dashboard → Logs

---

**Last Updated**: 2026-01-08
