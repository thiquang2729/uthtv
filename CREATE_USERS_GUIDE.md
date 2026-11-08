# Hướng Dẫn Tạo Users Trong Supabase

## VẤN ĐỀ
App đang loading vô tận vì không có users trong Supabase database.

## GIẢI PHÁP: Tạo users qua Supabase Dashboard

### Bước 1: Vào Supabase Dashboard
1. Mở trình duyệt: https://supabase.com/dashboard
2. Đăng nhập tài khoản Supabase của bạn
3. Chọn project: `gyttsftsqxapggejnnel`

### Bước 2: Tạo Auth Users
1. Vào menu bên trái: **Authentication** → **Users**
2. Click nút **Add user** (góc phải trên)
3. Tạo user thứ nhất:
   - **Email**: `admin@uth.edu.vn`
   - **Password**: `admin123`
   - **Auto Confirm User**: ✅ CHECK (quan trọng!)
   - Click **Create user**
   
4. Tạo user thứ hai:
   - **Email**: `phuocanh@uth.edu.vn`
   - **Password**: `admin123`
   - **Auto Confirm User**: ✅ CHECK
   - Click **Create user**

### Bước 3: Thêm thông tin vào users table
1. Vào menu: **Table Editor** → chọn table **users**
2. Click **Insert** → **Insert row**
3. Điền thông tin user thứ nhất:
   - **id**: Copy UUID từ Authentication Users (user admin@uth.edu.vn)
   - **name**: `Admin UTH-TV`
   - **email**: `admin@uth.edu.vn`
   - **role**: `ADMIN`
   - **department**: `TECHNICAL`
   - **base_salary**: `8000000`
   - **bank_number**: `0123456789`
   - **bank_name**: `Vietcombank`
   - **bank_holder**: `ADMIN UTH TV`
   - **active**: `true`
   - Click **Save**

4. Làm tương tự với user thứ hai:
   - **id**: Copy UUID từ Authentication Users (user phuocanh@uth.edu.vn)
   - **name**: `Phước Anh`
   - **email**: `phuocanh@uth.edu.vn`
   - **role**: `TEAM_LEAD`
   - **department**: `CONTENT`
   - **base_salary**: `5000000`
   - **bank_number**: `9876543210`
   - **bank_name**: `Techcombank`
   - **bank_holder**: `PHUOC ANH`
   - **active**: `true`

### Bước 4: Reload app
1. Quay lại trình duyệt app (localhost:5173)
2. Reload lại trang (Ctrl + R hoặc F5)
3. Bây giờ sẽ thấy trang đăng nhập với 2 users!

### Bước 5: Đăng nhập
- Email: `admin@uth.edu.vn`
- Password: `admin123`

## LƯU Ý
- **id** trong users table PHẢI GIỐNG **id** trong Authentication Users
- Nhớ check **Auto Confirm User** khi tạo auth user
- Nhớ set **active = true** trong users table
