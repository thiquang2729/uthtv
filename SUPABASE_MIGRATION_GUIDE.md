# 🚀 Migration Guide: NestJS → Supabase

## 📋 Tổng Quan

Chuyển từ kiến trúc:
```
[React] → [NestJS API] → [SQLite]
```

Sang:
```
[React on Vercel] → [Supabase (PostgreSQL + Auth + APIs)]
```

---

## ⚡ PHẦN 1: Setup Supabase (10 phút)

### Bước 1: Tạo Supabase Project

1. Đăng ký tại https://supabase.com (dùng GitHub)

2. Click **"New Project"**:
   - Organization: Tạo mới hoặc chọn có sẵn
   - Name: `uth-media-db`
   - Database Password: Tạo password mạnh (LƯU LẠI)
   - Region: **Southeast Asia (Singapore)**
   - Pricing Plan: **Free**

3. Click **"Create new project"** → Đợi 2-3 phút

### Bước 2: Setup Database Schema

1. Vào project → Click **"SQL Editor"** (icon database bên trái)

2. Click **"New query"**

3. Copy toàn bộ nội dung file `supabase-schema.sql` và paste vào

4. Click **"Run"** (hoặc Ctrl+Enter)

5. Kiểm tra: Vào **"Table Editor"** → Phải thấy 10 tables

### Bước 3: Lấy API Credentials

1. Vào **"Project Settings"** (icon gear ⚙️)

2. Click **"API"** tab

3. Copy 2 values:
   - **Project URL**: `https://xxxxx.supabase.co`
   - **anon public**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (key dài)

4. Lưu lại 2 giá trị này!

---

## 💻 PHẦN 2: Update Code (20 phút)

### Bước 1: Update Environment Variables

Sửa file `client/.env.local`:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Sửa file `client/.env.production`:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

⚠️ **Thay bằng values từ Bước 3 phần 1**

### Bước 2: Test Connection

```bash
cd client
npm run dev
```

Mở browser console (F12), phải thấy:
- Không có error về Supabase URL
- Trang login load được

---

## 🔄 PHẦN 3: Migration Status

### ✅ Đã Hoàn Thành:

- [x] Cài đặt Supabase client (`@supabase/supabase-js`)
- [x] Tạo config file (`client/src/lib/supabase.ts`)
- [x] Tạo database schema SQL
- [x] Update .env files

### 🚧 Cần Làm Tiếp:

#### 1. Authentication (`client/src/services/auth.ts`)
- [ ] Migrate login từ NestJS → Supabase Auth
- [ ] Update token management
- [ ] Update session handling

#### 2. API Services (`client/src/services/api.ts`)
- [ ] Migrate payroll APIs → Supabase queries
- [ ] Migrate jobs APIs → Supabase queries
- [ ] Migrate devices APIs → Supabase queries
- [ ] Migrate audit APIs → Supabase queries

#### 3. Business Logic
- [ ] Tạo Database Functions cho tính toán phức tạp
- [ ] Tạo Edge Functions cho Excel export
- [ ] Migrate file upload logic

---

## 📊 PHẦN 4: Chi Tiết Migration Từng API

### Authentication

**Cũ (NestJS)**:
```typescript
await api.post('/auth/login', { email, password });
```

**Mới (Supabase)**:
```typescript
await supabase.auth.signInWithPassword({ email, password });
```

### Get Users

**Cũ**:
```typescript
await api.get('/auth/users');
```

**Mới**:
```typescript
const { data, error } = await supabase
  .from('users')
  .select('*')
  .order('name');
```

### Get Jobs

**Cũ**:
```typescript
await api.get('/jobs', { params: { month, year } });
```

**Mới**:
```typescript
const { data, error } = await supabase
  .from('jobs')
  .select(`
    *,
    assignments:job_assignments(
      *,
      user:users(*)
    )
  `)
  .gte('date', `${year}-${month}-01`)
  .lte('date', `${year}-${month}-31`);
```

---

## 🚀 PHẦN 5: Deploy lên Vercel

### Bước 1: Push code lên GitHub

```bash
git add .
git commit -m "Migrate to Supabase"
git push origin master
```

### Bước 2: Deploy lên Vercel

1. Vào https://vercel.com → **New Project**

2. Import repository

3. Configure:
   - Framework: **Vite**
   - Root Directory: **client**
   - Build Command: `npm run build`
   - Output Directory: `dist`

4. **Environment Variables**:
   ```
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

5. Click **Deploy** → Đợi 2-3 phút

6. URL: `https://uth-media.vercel.app`

---

## ⚠️ Lưu Ý Quan Trọng

### 1. Row Level Security (RLS)

Database schema đã enable RLS và cho phép tất cả authenticated users.

**Nếu cần phân quyền chi tiết hơn**, sửa policies trong Supabase:

```sql
-- Chỉ ADMIN mới edit users
CREATE POLICY "Only admin can update users" 
ON users FOR UPDATE 
USING (
  auth.jwt() ->> 'role' = 'ADMIN'
);
```

### 2. Password Hashing

Supabase Auth tự động hash password, **KHÔNG CẦN** bcrypt thủ công.

Nếu dùng custom auth (không dùng Supabase Auth), cần hash trong Edge Function.

### 3. File Upload (Avatar, QR Code)

**Option 1: Supabase Storage (Khuyến nghị)**
```typescript
const { data, error } = await supabase.storage
  .from('avatars')
  .upload(`${userId}/avatar.jpg`, file);
```

**Option 2: Base64 trong database (như hiện tại)**
- Giữ nguyên logic compress và lưu base64
- Không cần thay đổi

### 4. Excel Export

Cần tạo **Edge Function** vì browser không thể generate file lớn.

Hoặc giữ logic export ở client (như hiện tại).

---

## 🐛 Troubleshooting

### "Invalid API key"
- Check lại `VITE_SUPABASE_ANON_KEY` trong .env
- Đảm bảo copy đúng key từ Supabase Dashboard

### "Row Level Security" errors
- Check policies trong SQL Editor
- Temporary fix: Disable RLS cho testing:
  ```sql
  ALTER TABLE users DISABLE ROW LEVEL SECURITY;
  ```

### CORS errors
- Supabase tự động handle CORS, không cần config

---

## 📝 Next Steps

1. **TẠO SUPABASE PROJECT** → Làm theo PHẦN 1

2. **UPDATE .ENV FILES** → Copy URL và Key vào

3. **TEST CONNECTION** → Chạy `npm run dev` và check console

4. **TIẾP TỤC MIGRATION** → Tôi sẽ giúp migrate từng API module

---

## 💰 Chi Phí

### Free Tier (Đủ cho production nhỏ/medium):
- Database: 500MB (có thể nâng lên 8GB)
- Auth: Unlimited users
- Storage: 1GB
- Edge Functions: 500K invocations/month
- Bandwidth: 2GB/month

### Nếu vượt quá:
- **Pro Plan**: $25/month
  - 8GB database
  - 100GB storage
  - 2M Edge Functions

---

Bạn đã sẵn sàng? Hãy bắt đầu với **PHẦN 1: Setup Supabase**!
