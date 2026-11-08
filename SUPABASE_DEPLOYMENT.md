# ✅ Supabase Migration Complete!

## 🎉 Đã Hoàn Thành

- ✅ Cài đặt Supabase client library
- ✅ Tạo database schema (10 tables)
- ✅ Config Supabase credentials  
- ✅ Migrate toàn bộ API từ NestJS → Supabase
- ✅ Update tất cả components

---

## 🧪 TEST LOCAL (5 phút)

### Bước 1: Start Dev Server

```bash
cd client
npm run dev
```

### Bước 2: Mở Browser

```
http://localhost:5173
```

### Bước 3: Test Login

**Thông tin đăng nhập:**
- Email: `admin@uth.edu.vn`
- Password: `admin123`

hoặc:

- Email: `phuocanh@uth.edu.vn`
- Password: `admin123`

### Bước 4: Kiểm Tra Console

Mở F12 → Console, **KHÔNG được có lỗi** như:
- ❌ "Invalid API key"
- ❌ "CORS error"
- ❌ "Network error"

Phải thấy:
- ✅ Trang login hiển thị
- ✅ Đăng nhập thành công
- ✅ Load được danh sách users (2 người)

---

## 🚀 DEPLOY LÊN VERCEL (5 phút)

### Bước 1: Commit Code

```bash
git add .
git commit -m "Migrate to Supabase - remove NestJS backend"
git push origin master
```

### Bước 2: Deploy Vercel

1. Vào https://vercel.com → **New Project**

2. Import repository từ GitHub

3. Cấu hình:
   - **Project Name**: `uth-media-system`
   - **Framework Preset**: `Vite`
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

4. **Environment Variables** (QUAN TRỌNG!):
   ```
   VITE_SUPABASE_URL=https://gyttsftsqxapggejnnel.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHRzZnRzcXhhcGdnZWpubmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMDgwOTQsImV4cCI6MjEwOTY4NDA5NH0.KPphtb51qLPTXXkF3zJ9LAeKBPy_ew7ZBR3e6fAdWs8
   ```

5. Click **"Deploy"** → Đợi 2-3 phút

6. Done! URL: `https://uth-media-system.vercel.app`

---

## 🎯 Kiểm Tra Sau Deploy

### Test Production:

1. Mở URL Vercel: `https://uth-media-system.vercel.app`

2. Đăng nhập với:
   - Email: `admin@uth.edu.vn`
   - Password: `admin123`

3. Test các chức năng:
   - [ ] Login thành công
   - [ ] Xem bảng chấm công (Matrix)
   - [ ] Xem hồ sơ nhân sự
   - [ ] Tạo job mới (nếu là admin)
   - [ ] Upload avatar / QR code
   - [ ] Cổng thông tin cá nhân

---

## 📁 Cấu Trúc Mới

```
UTH_MEDIA/
├── client/                    # React App (deploy lên Vercel)
│   ├── src/
│   │   ├── lib/
│   │   │   └── supabase.ts   # Supabase client config
│   │   ├── services/
│   │   │   ├── api.ts        # Old API (không dùng)
│   │   │   └── supabaseApi.ts # NEW! Supabase API
│   │   ├── components/
│   │   └── ...
│   ├── .env.local            # Local config
│   └── .env.production       # Production config
│
├── server/                   # NestJS (KHÔNG CẦN NỮA)
│   └── ... (có thể xóa sau khi confirm)
│
├── supabase-schema.sql       # Database schema
└── SUPABASE_DEPLOYMENT.md    # File này
```

---

## ⚠️ Lưu Ý Quan Trọng

### 1. Folder `server/` - Có thể xóa?

**CHƯA XÓA NGAY!** Giữ lại để backup.

Sau khi test production ổn định 1-2 tuần, có thể:
```bash
# Backup trước
tar -czf server-backup.tar.gz server/

# Xóa
rm -rf server/
```

### 2. Authentication

Supabase Auth đã được tích hợp. Passwords được hash tự động.

**Tạo user mới:**
1. Vào Supabase Dashboard → Authentication → Users
2. Click "Add user" → Điền email/password
3. Vào SQL Editor và thêm vào bảng `users`:
   ```sql
   INSERT INTO users (id, name, email, role, department, base_salary, active)
   VALUES (
     'user-auth-id-from-step-2',
     'Tên Nhân Viên',
     'email@uth.edu.vn',
     'EMPLOYEE',
     'CONTENT',
     4000000,
     true
   );
   ```

### 3. File Upload (Avatar, QR Code)

Hiện tại: **Base64 trong database** (giữ nguyên logic cũ)

Nếu muốn dùng Supabase Storage (tối ưu hơn):
1. Vào Supabase Dashboard → Storage
2. Tạo bucket `avatars` và `qr-codes`
3. Update code trong `EmployeePortal.tsx`

### 4. Excel Export

Hiện tại: Generate ở client-side bằng ExcelJS

Nếu file quá lớn, có thể tạo Supabase Edge Function.

### 5. Row Level Security (RLS)

Database đã enable RLS nhưng policy cho phép tất cả authenticated users.

**Để phân quyền chi tiết:**
```sql
-- Chỉ admin edit users
DROP POLICY IF EXISTS "Allow all for authenticated users" ON users;

CREATE POLICY "Users can view all" ON users
FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Only admin can edit users" ON users
FOR UPDATE USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'ADMIN'
);
```

---

## 💰 Chi Phí

### Supabase Free Tier:
- Database: 500MB (đủ cho 1000+ users)
- Auth: Unlimited users
- API calls: Unlimited
- Bandwidth: 2GB/month

### Vercel Free Tier:
- Bandwidth: 100GB/month
- Builds: 6000 phút/month
- Serverless invocations: Unlimited

### TỔNG: **$0/month** (hoàn toàn miễn phí)

---

## 🐛 Troubleshooting

### "Invalid API key"
- Kiểm tra `.env.production` có đúng key không
- Redeploy Vercel sau khi update env vars

### "User not found" sau login
- Kiểm tra bảng `users` trong Supabase
- Email trong Auth phải khớp với email trong table

### "Row Level Security" error
- Tạm thời disable RLS:
  ```sql
  ALTER TABLE users DISABLE ROW LEVEL SECURITY;
  ```

### CORS errors
- Supabase tự động handle CORS, không cần config

---

## 📞 Support

Nếu gặp vấn đề:
1. Check console logs: F12 → Console
2. Check Supabase logs: Dashboard → Logs → Error Logs
3. Check Vercel logs: Dashboard → Deployments → View Function Logs

---

## ✅ DONE!

Bạn đã có hệ thống:
- ✅ React frontend trên Vercel
- ✅ PostgreSQL database trên Supabase
- ✅ Authentication built-in
- ✅ Hoàn toàn miễn phí
- ✅ Không cần maintain server

**URLs:**
- Frontend: `https://uth-media-system.vercel.app`
- Database: `https://gyttsftsqxapggejnnel.supabase.co`
- Supabase Dashboard: `https://supabase.com/dashboard/project/gyttsftsqxapggejnnel`
