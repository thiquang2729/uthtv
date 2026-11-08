# ⚡ Quick Deploy - 5 Phút Lên Production

## 🎯 Tổng Quan
- **Frontend**: Vercel (miễn phí)
- **Backend**: Render (miễn phí)

---

## 📋 Checklist Trước Khi Deploy

- [ ] Code đã được push lên GitHub
- [ ] Có tài khoản GitHub
- [ ] Đã test chạy được ở localhost

---

## 🚀 BƯỚC 1: Deploy Backend (5 phút)

### 1.1. Tạo tài khoản Render
👉 https://render.com → Sign up with GitHub

### 1.2. Tạo Web Service
1. Dashboard → **New +** → **Web Service**
2. Connect repository của bạn
3. Điền thông tin:

```
Name: uth-media-server
Region: Singapore
Root Directory: server
Build Command: npm install && npx prisma generate && npm run build
Start Command: npm run start:prod
```

### 1.3. Environment Variables
Click **Add Environment Variable** và thêm:

```
NODE_ENV=production
PORT=3001
DATABASE_URL=file:./prisma/dev.db
JWT_SECRET=uth-media-secret-2024-change-this
```

### 1.4. Deploy
Click **Create Web Service** → Đợi 5 phút

### 1.5. Setup Database
Sau khi deploy xong, vào **Shell** tab và chạy:

```bash
cd server
npx prisma migrate deploy
npx prisma db seed
```

### 1.6. Lưu URL
Copy URL server (dạng: `https://uth-media-server.onrender.com`)

✅ **Backend xong!**

---

## 🌐 BƯỚC 2: Deploy Frontend (3 phút)

### 2.1. Cập nhật API URL
Sửa file `client/.env.production`:

```env
VITE_API_BASE_URL=https://uth-media-server.onrender.com/api
```

⚠️ **Thay bằng URL Render của bạn (từ bước 1.6)**

### 2.2. Commit thay đổi
```bash
git add client/.env.production
git commit -m "Update API URL for production"
git push
```

### 2.3. Tạo tài khoản Vercel
👉 https://vercel.com → Sign up with GitHub

### 2.4. Import Project
1. Dashboard → **Add New** → **Project**
2. Import repository của bạn
3. Cấu hình:

```
Project Name: uth-media-client
Framework: Vite
Root Directory: client
Build Command: npm run build
Output Directory: dist
```

### 2.5. Environment Variable
Thêm biến môi trường:

```
VITE_API_BASE_URL=https://uth-media-server.onrender.com/api
```

⚠️ **Thay bằng URL Render của bạn**

### 2.6. Deploy
Click **Deploy** → Đợi 2 phút

✅ **Frontend xong!**

---

## ✅ BƯỚC 3: Kiểm Tra

### Test Backend
Mở: `https://uth-media-server.onrender.com/api/auth/users`

Phải thấy JSON danh sách users.

### Test Frontend
Mở: `https://uth-media-client.vercel.app`

Đăng nhập với:
- Email: `admin@uth.edu.vn`
- Password: `admin123`

---

## 🎉 Hoàn Tất!

**URLs của bạn:**
- Frontend: `https://uth-media-client.vercel.app`
- Backend: `https://uth-media-server.onrender.com/api`

---

## ⚠️ Lưu Ý Quan Trọng

### 1. Render Free Tier "Ngủ"
- Server sẽ ngủ sau 15 phút không dùng
- Request đầu tiên sẽ chậm (30-60s)
- Các request sau sẽ nhanh
- **Giải pháp**: Upgrade lên paid ($7/tháng) hoặc dùng cron job ping server

### 2. Database SQLite Không Persistent
- SQLite sẽ reset khi redeploy
- **Khuyến nghị**: Dùng PostgreSQL cho production
- Render có PostgreSQL free tier

### 3. Upload File Size
- Render giới hạn request 10MB
- Code đã có nén ảnh tự động
- Nếu vẫn lỗi, giảm size trong `imageCompression.ts`

---

## 🔄 Deploy Lại Khi Có Thay Đổi

### Frontend (Vercel)
- Push code lên GitHub → Vercel tự động deploy
- Hoặc: `vercel --prod` trong folder `client`

### Backend (Render)  
- Push code lên GitHub → Render tự động deploy
- Hoặc: Vào Dashboard → Manual Deploy

---

## 🐛 Troubleshooting

### "CORS error"
- Thêm URL Vercel vào `server/src/main.ts` (đã có sẵn)
- Redeploy backend

### "401 Unauthorized"
- Xóa localStorage: `localStorage.clear()`
- Đăng nhập lại

### "Cannot load users"
- Kiểm tra URL trong `.env.production`
- Xem logs trên Render Dashboard

---

## 📞 Support

Nếu gặp vấn đề, check:
1. Render logs: Dashboard → Service → Logs
2. Vercel logs: Dashboard → Deployments → View logs
3. Browser console: F12 → Console tab
