# Hướng dẫn Deploy UTH-TV Media System

## Tổng quan
Project này bao gồm:
- **Frontend**: Vite + React + TypeScript (folder `client/`)
- **Backend**: NestJS + Prisma + SQLite (folder `server/`)

## Phương án 1: Deploy riêng Frontend và Backend

### A. Deploy Backend lên Railway

1. **Đăng ký tài khoản tại** https://railway.app

2. **Tạo project mới:**
   - Click "New Project" → "Deploy from GitHub repo"
   - Chọn repository của bạn
   - Root Directory: `server`
   - Build Command: `npm install && npx prisma generate && npm run build`
   - Start Command: `npm run start:prod`

3. **Thêm biến môi trường:**
   ```
   PORT=3001
   DATABASE_URL=file:./prisma/dev.db
   JWT_SECRET=your-secret-key-here-change-in-production
   ```

4. **Sau khi deploy, Railway sẽ cho bạn URL:**
   ```
   https://your-backend.railway.app
   ```

5. **Chạy migration và seed:**
   - Vào Railway console và chạy:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```

### B. Deploy Frontend lên Vercel

1. **Đăng ký tài khoản tại** https://vercel.com

2. **Import project:**
   - Click "Add New" → "Project"
   - Import repository từ GitHub
   - Root Directory: `client`
   - Framework Preset: `Vite`

3. **Cấu hình Build:**
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`

4. **Thêm Environment Variables:**
   ```
   VITE_API_URL=https://your-backend.railway.app/api
   ```

5. **Deploy** - Vercel sẽ tự động build và deploy

6. **Sau khi deploy xong, bạn sẽ có URL:**
   ```
   https://your-project.vercel.app
   ```

---

## Phương án 2: Deploy cả 2 lên Railway

### Deploy Backend

Giống như trên (Railway - phần A)

### Deploy Frontend (Static Site)

1. **Tạo project mới trên Railway**
2. **Cấu hình:**
   - Root Directory: `client`
   - Build Command: `npm install && npm run build`
   - Start Command: `npx serve -s dist -l 3000`

3. **Thêm biến môi trường:**
   ```
   VITE_API_URL=https://your-backend.railway.app/api
   ```

4. **Cài thêm serve:**
   - Thêm vào `client/package.json`:
   ```json
   "dependencies": {
     "serve": "^14.2.0"
   }
   ```

---

## Phương án 3: Deploy lên VPS/Server riêng

### Yêu cầu
- Ubuntu 20.04+ hoặc tương đương
- Node.js 18+
- Nginx
- PM2

### Các bước

1. **Clone repository:**
```bash
git clone https://github.com/your-repo/uth-tv-media.git
cd uth-tv-media
```

2. **Setup Backend:**
```bash
cd server
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run build
pm2 start dist/main.js --name uth-backend
```

3. **Setup Frontend:**
```bash
cd ../client
npm install
npm run build
```

4. **Cấu hình Nginx:**
```nginx
# Frontend
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/uth-tv-media/client/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to backend
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

5. **Restart Nginx:**
```bash
sudo systemctl restart nginx
```

---

## Checklist sau khi Deploy

- [ ] Backend đang chạy và trả về data
- [ ] Frontend kết nối được với backend
- [ ] Đăng nhập được với tài khoản admin
- [ ] Test các chức năng chính:
  - [ ] Xem bảng chấm công
  - [ ] Tạo job mới (admin)
  - [ ] Xuất Excel
  - [ ] Upload ảnh QR code / avatar
  - [ ] Cổng thông tin nhân viên

---

## Troubleshooting

### Frontend không kết nối được Backend
- Kiểm tra `VITE_API_URL` có đúng không
- Kiểm tra CORS trong backend (`server/src/main.ts`)
- Mở DevTools → Network tab để xem request có failed không

### Backend bị lỗi database
- Chạy lại migration: `npx prisma migrate deploy`
- Chạy seed: `npx prisma db seed`

### Upload file quá lớn
- Tăng limit trong `server/src/main.ts` (dòng 9-10)
- Railway/Vercel có giới hạn request body, có thể cần nén ảnh nhỏ hơn

### Không đăng nhập được
- Check JWT_SECRET có được set chưa
- Kiểm tra database có user admin chưa: `admin@uth.edu.vn` / `admin123`

---

## Các lệnh hữu ích

### Development
```bash
# Start backend
cd server && npm run start:dev

# Start frontend  
cd client && npm run dev
```

### Production Build Test
```bash
# Build backend
cd server && npm run build && npm run start:prod

# Build frontend
cd client && npm run build && npx serve -s dist
```

### Database
```bash
# Create migration
cd server && npx prisma migrate dev --name migration_name

# Reset database
npx prisma migrate reset

# Seed data
npx prisma db seed
```

---

## Liên hệ hỗ trợ

Nếu gặp vấn đề khi deploy, hãy kiểm tra:
1. Logs của Backend (Railway/Vercel logs)
2. Browser Console (F12) → Network/Console tabs
3. Đảm bảo environment variables được set đúng
