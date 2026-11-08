# Cấu Hình Supabase Cho Vercel Domain

## ⚠️ QUAN TRỌNG: Phải làm sau khi deploy xong!

Sau khi Vercel deploy xong, bạn sẽ có URL production (vd: `https://uth-tv.vercel.app`).
Cần thêm URL này vào Supabase để cho phép authentication.

## Các Bước:

### 1. Lấy URL Production Từ Vercel
- Sau khi deploy xong, copy URL (vd: `https://uth-tv.vercel.app`)

### 2. Vào Supabase Dashboard
1. Mở: https://supabase.com/dashboard
2. Login tài khoản
3. Chọn project: `gyttsftsqxapggejnnel`

### 3. Cấu Hình Authentication URLs
1. Menu bên trái: **Authentication** → **URL Configuration**

2. **Site URL**: 
   - Điền: `https://uth-tv.vercel.app` (URL Vercel của bạn)

3. **Redirect URLs**: 
   - Click **Add URL**
   - Thêm: `https://uth-tv.vercel.app/**`
   - Thêm: `http://localhost:5173/**` (giữ lại cho dev)

4. Click **Save**

### 4. Test Production App
1. Mở URL Vercel: `https://uth-tv.vercel.app`
2. Đăng nhập với:
   - Email: `admin@uth.edu.vn`
   - Password: `admin123`
3. Kiểm tra mọi chức năng hoạt động

## Nếu Gặp Lỗi

### Lỗi: "Invalid login credentials"
- Kiểm tra user đã có trong Supabase chưa
- Vào **Authentication** → **Users** → kiểm tra email

### Lỗi: "Network error" hoặc CORS
- Kiểm tra đã thêm Vercel URL vào Redirect URLs chưa
- Kiểm tra Environment Variables trong Vercel settings

### Lỗi: White screen / Blank page
- Mở Console (F12) xem lỗi gì
- Kiểm tra Environment Variables đã đúng chưa
- Rebuild lại project trong Vercel

## Kiểm Tra Environment Variables Trong Vercel

1. Vào Vercel Dashboard → Project `uth-tv`
2. **Settings** → **Environment Variables**
3. Kiểm tra có 2 biến:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Nếu thiếu hoặc sai → Edit → Save → Redeploy

## Rebuild Nếu Cần

Nếu cần rebuild sau khi sửa environment variables:
1. Vào **Deployments** tab
2. Click vào deployment mới nhất
3. Click **⋯** (menu) → **Redeploy**

## URLs Cần Nhớ

- **Production App**: https://your-app.vercel.app (lấy sau khi deploy)
- **Vercel Dashboard**: https://vercel.com/dashboard
- **Supabase Dashboard**: https://supabase.com/dashboard/project/gyttsftsqxapggejnnel
