# Hướng Dẫn Deploy Lên Vercel

## Kiến Trúc
```
[Vite Client trên Vercel] <---> [Supabase (Database + Auth + APIs)]
```

## Bước 1: Chuẩn bị

### 1.1. Kiểm tra code đã commit chưa
```bash
git status
git add .
git commit -m "Migrate to Supabase - ready for deployment"
git push origin main
```

### 1.2. Kiểm tra .env.production
File `client/.env.production` đã có:
```env
VITE_SUPABASE_URL=https://gyttsftsqxapggejnnel.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHRzZnRzcXhhcGdnZWpubmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMDgwOTQsImV4cCI6MjEwOTY4NDA5NH0.KPphtb51qLPTXXkF3zJ9LAeKBPy_ew7ZBR3e6fAdWs8
```

## Bước 2: Deploy Lên Vercel

### Option A: Deploy qua Vercel CLI (NHANH NHẤT)

1. **Install Vercel CLI** (nếu chưa có):
```bash
npm install -g vercel
```

2. **Login vào Vercel**:
```bash
vercel login
```

3. **Deploy từ folder client**:
```bash
cd client
vercel
```

4. **Trả lời các câu hỏi**:
   - Set up and deploy? → **Y**
   - Which scope? → Chọn account của bạn
   - Link to existing project? → **N** (lần đầu)
   - Project name? → `uth-media` (hoặc tên khác)
   - In which directory is your code? → **./** (đang ở trong folder client rồi)
   - Want to override settings? → **Y**
   - Build Command? → `npm run build`
   - Output Directory? → `dist`
   - Development Command? → `npm run dev`

5. **Deploy production**:
```bash
vercel --prod
```

### Option B: Deploy qua Vercel Dashboard (DỄ HÌNH DUNG)

1. **Vào Vercel Dashboard**: https://vercel.com/new

2. **Import Git Repository**:
   - Click **Add New** → **Project**
   - Connect GitHub/GitLab account nếu chưa
   - Chọn repository `UTH_MEDIA`
   - Click **Import**

3. **Configure Project**:
   - **Framework Preset**: Vite
   - **Root Directory**: `client` ← **QUAN TRỌNG!**
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

4. **Environment Variables** (QUAN TRỌNG!):
   Click **Environment Variables** và thêm:
   ```
   VITE_SUPABASE_URL = https://gyttsftsqxapggejnnel.supabase.co
   VITE_SUPABASE_ANON_KEY = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHRzZnRzcXhhcGdnZWpubmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMDgwOTQsImV4cCI6MjEwOTY4NDA5NH0.KPphtb51qLPTXXkF3zJ9LAeKBPy_ew7ZBR3e6fAdWs8
   ```

5. **Click Deploy** và đợi 2-3 phút

## Bước 3: Cấu hình Supabase cho Production

### 3.1. Thêm Domain Vercel vào Supabase
1. Vào Supabase Dashboard: https://supabase.com/dashboard
2. Chọn project: `gyttsftsqxapggejnnel`
3. **Authentication** → **URL Configuration**
4. **Site URL**: Thêm URL Vercel vừa deploy (vd: `https://uth-media.vercel.app`)
5. **Redirect URLs**: Thêm:
   - `https://uth-media.vercel.app/**`
   - `http://localhost:5173/**` (cho dev)

### 3.2. Enable Email Confirmations (Optional)
1. **Authentication** → **Providers** → **Email**
2. **Confirm email**: Bật hoặc tắt tùy nhu cầu
3. Nếu tắt → users có thể login ngay không cần confirm email

## Bước 4: Test Production

1. **Mở URL Vercel** (vd: `https://uth-media.vercel.app`)
2. **Login** với:
   - Email: `admin@uth.edu.vn`
   - Password: `admin123`
3. **Kiểm tra**:
   - ✅ Đăng nhập thành công
   - ✅ Hiển thị bảng lương
   - ✅ Tạo/sửa/xóa jobs
   - ✅ Quản lý thiết bị

## Bước 5: Setup Custom Domain (Optional)

1. **Vào Vercel Dashboard** → Project `uth-media`
2. **Settings** → **Domains**
3. **Add Domain**: Nhập domain của bạn (vd: `media.uth.edu.vn`)
4. **Configure DNS** theo hướng dẫn của Vercel:
   - Type: `CNAME`
   - Name: `media` (hoặc `@` cho root domain)
   - Value: `cname.vercel-dns.com`
5. Đợi DNS propagate (5-30 phút)

## Troubleshooting

### Lỗi: "Failed to load resource: 404"
- Kiểm tra **Root Directory** = `client` trong Vercel settings
- Rebuild project

### Lỗi: "Supabase connection failed"
- Kiểm tra Environment Variables đã đúng chưa
- Kiểm tra Supabase URL Configuration đã có domain Vercel chưa

### Lỗi: Build failed
```bash
# Test build locally trước:
cd client
npm run build
```

### Lỗi: Users không load được
- Vào Supabase → Table Editor → users table
- Kiểm tra có users chưa
- Kiểm tra RLS policies đã đúng chưa

## Deploy Update Sau Này

Mỗi khi có code mới:

**Cách 1: Auto Deploy (Recommended)**
```bash
git add .
git commit -m "Update features"
git push origin main
```
→ Vercel tự động deploy!

**Cách 2: Manual Deploy**
```bash
cd client
vercel --prod
```

## URLs Quan Trọng

- **Production**: https://your-app.vercel.app (sẽ có sau khi deploy)
- **Supabase Dashboard**: https://supabase.com/dashboard
- **Vercel Dashboard**: https://vercel.com/dashboard

## Lưu Ý

✅ **KHÔNG cần backend server** - Supabase lo hết
✅ **KHÔNG cần Render.com** - chỉ dùng Vercel
✅ **Environment variables** quan trọng - không có là lỗi
✅ **Root Directory = client** trong Vercel settings
