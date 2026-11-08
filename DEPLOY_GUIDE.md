# 🚀 Hướng Dẫn Deploy UTH Media System

## Tổng Quan
- **Frontend (Client)**: Deploy lên **Vercel** 
- **Backend (Server)**: Deploy lên **Render**

---

## 📦 PHẦN 1: Deploy Backend lên Render

### Bước 1: Chuẩn bị

1. Đăng ký tài khoản tại https://render.com (dùng GitHub để đăng ký)
2. Push code lên GitHub repository của bạn

### Bước 2: Tạo Web Service trên Render

1. Vào Render Dashboard → Click **"New +"** → Chọn **"Web Service"**

2. Connect GitHub repository của bạn

3. Cấu hình như sau:
   - **Name**: `uth-media-server`
   - **Region**: `Singapore` (gần VN nhất)
   - **Branch**: `master` hoặc `main`
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: 
     ```bash
     npm install && npx prisma generate && npm run build
     ```
   - **Start Command**:
     ```bash
     npm run start:prod
     ```

4. **Environment Variables** - Click "Add Environment Variable":
   ```
   NODE_ENV=production
   PORT=3001
   DATABASE_URL=file:./prisma/dev.db
   JWT_SECRET=your-secret-key-change-this-in-production-123456
   ```

5. **Instance Type**: Chọn `Free` (hoặc paid nếu cần)

6. Click **"Create Web Service"**

### Bước 3: Chạy Database Migration & Seed

1. Sau khi deploy xong, vào **Shell** tab của Render service

2. Chạy các lệnh sau:
   ```bash
   cd server
   npx prisma migrate deploy
   npx prisma db seed
   ```

3. Kiểm tra server đang chạy:
   - URL sẽ có dạng: `https://uth-media-server.onrender.com`
   - Test API: `https://uth-media-server.onrender.com/api/auth/users`

### Bước 4: Lưu lại URL Server

Copy URL của server (ví dụ: `https://uth-media-server.onrender.com`)

---

## 🌐 PHẦN 2: Deploy Frontend lên Vercel

### Bước 1: Chuẩn bị

1. Đăng ký tài khoản tại https://vercel.com (dùng GitHub để đăng ký)

2. Cập nhật file `client/.env.production`:
   ```env
   VITE_API_BASE_URL=https://uth-media-server.onrender.com/api
   ```
   ⚠️ **Thay `uth-media-server.onrender.com` bằng URL Render của bạn**

### Bước 2: Deploy lên Vercel

**Cách 1: Qua Web Interface (Khuyên dùng)**

1. Vào Vercel Dashboard → Click **"Add New"** → **"Project"**

2. Import repository từ GitHub

3. Cấu hình:
   - **Project Name**: `uth-media-client`
   - **Framework Preset**: `Vite`
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

4. **Environment Variables**:
   ```
   VITE_API_BASE_URL=https://uth-media-server.onrender.com/api
   ```
   ⚠️ **Nhớ thay URL của bạn**

5. Click **"Deploy"**

6. Đợi 2-3 phút, Vercel sẽ cho bạn URL:
   ```
   https://uth-media-client.vercel.app
   ```

**Cách 2: Qua Vercel CLI**

```bash
# Cài đặt Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
cd client
vercel --prod
```

---

## 🔧 PHẦN 3: Cấu hình CORS trên Server

Sau khi có URL Vercel, cần thêm vào CORS whitelist:

1. Mở file `server/src/main.ts`

2. Tìm phần CORS config và thêm URL Vercel:
   ```typescript
   app.enableCors({
     origin: [
       'http://localhost:5173',
       'https://uth-media-client.vercel.app', // Thêm URL Vercel của bạn
     ],
     credentials: true,
   });
   ```

3. Commit và push lên GitHub → Render sẽ tự động deploy lại

---

## ✅ PHẦN 4: Kiểm Tra Sau Khi Deploy

### Test Backend (Render)
1. Mở `https://your-server.onrender.com/api/auth/users`
2. Phải thấy danh sách users (JSON)

### Test Frontend (Vercel)  
1. Mở `https://your-client.vercel.app`
2. Phải thấy trang đăng nhập
3. Đăng nhập với:
   - Email: `admin@uth.edu.vn`
   - Password: `admin123`

### Checklist
- [ ] Server trả về data khi gọi API
- [ ] Trang login hiển thị đúng
- [ ] Đăng nhập thành công
- [ ] Load được bảng chấm công
- [ ] Upload ảnh QR/avatar được
- [ ] Export Excel hoạt động

---

## 🐛 Troubleshooting

### Lỗi CORS
**Triệu chứng**: Console hiện `CORS policy: No 'Access-Control-Allow-Origin'`

**Giải pháp**:
- Thêm URL Vercel vào CORS whitelist trong `server/src/main.ts`
- Redeploy server trên Render

### Lỗi 401 Unauthorized
**Triệu chứng**: Đăng nhập được nhưng không load data

**Giải pháp**:
- Kiểm tra JWT token có được lưu trong localStorage không (F12 → Application → Local Storage)
- Xem log console có `hasToken: true` không

### Server ngủ (Free tier Render)
**Triệu chứng**: Request đầu tiên mất 30-60s

**Giải pháp**:
- Render free tier sẽ "ngủ" sau 15 phút không dùng
- Request đầu tiên sẽ đánh thức server (chậm)
- Upgrade lên paid tier để server chạy 24/7

### Database bị mất data
**Triệu chứng**: Sau khi redeploy, user/data bị mất

**Giải pháp**:
- SQLite file-based database sẽ bị reset khi redeploy
- Nên dùng PostgreSQL cho production:
  1. Tạo PostgreSQL database trên Render (Add New → PostgreSQL)
  2. Cập nhật `DATABASE_URL` trong Environment Variables
  3. Sửa `schema.prisma` từ `sqlite` sang `postgresql`

---

## 📝 Các Lệnh Hữu Ích

### Deploy lại Frontend
```bash
cd client
vercel --prod
```

### Xem logs Backend (Render)
- Vào Render Dashboard → Chọn service → Tab "Logs"

### Update Environment Variables
- Render: Dashboard → Service → Environment → Edit
- Vercel: Dashboard → Project → Settings → Environment Variables

### Rollback nếu có lỗi
- Render: Tab "Events" → Chọn deploy cũ → "Redeploy"
- Vercel: Dashboard → Deployments → Chọn version cũ → "Promote to Production"

---

## 💰 Chi Phí

### Free Tier
- **Render**: 750 giờ/tháng miễn phí (đủ cho 1 service chạy 24/7)
- **Vercel**: Unlimited deployments, 100GB bandwidth/tháng

### Nếu cần nâng cấp
- **Render**: $7/tháng cho instance luôn chạy
- **Vercel**: $20/tháng cho team plan

---

## 🆘 Hỗ Trợ

Nếu gặp vấn đề:
1. Kiểm tra logs trên Render/Vercel
2. Mở F12 → Console/Network tab để xem lỗi
3. Đảm bảo Environment Variables đã set đúng

**URLs quan trọng cần lưu:**
- Backend URL: `https://uth-media-server.onrender.com`
- Frontend URL: `https://uth-media-client.vercel.app`
