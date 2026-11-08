# Setup: Thêm Nhân Viên Trực Tiếp Trên Web

## Bước 1: Cài Supabase CLI

**Chọn 1 trong 2 cách:**

### Cách 1: Dùng NPM (Khuyên dùng)
```powershell
npm install -g supabase
```

### Cách 2: Dùng Scoop
```powershell
scoop install supabase
```

## Bước 2: Login Supabase

```powershell
supabase login
```

Sẽ mở browser để login vào Supabase account của bạn.

## Bước 3: Deploy Edge Function

### Cách Tự Động (Khuyên dùng):
```powershell
.\deploy-function.ps1
```

### Cách Thủ Công:
```powershell
# Link project
supabase link --project-ref gyttsftsqxapggejnnel

# Deploy function
supabase functions deploy create-user
```

## Bước 4: Test

1. Sau khi deploy xong, build và deploy lại app
2. Vào trang "Nhân Sự" → Click "Thêm Nhân Viên"
3. Điền thông tin → Lưu
4. Nhân viên mới sẽ được tạo!

## Bước 5: Deploy App Update

```bash
git add .
git commit -m "Add Edge Function for creating employees"
git push origin master
```

Vercel sẽ tự động deploy.

## Lưu Ý

- **Edge Function** chạy trên Supabase (serverless)
- Dùng **service_role key** (an toàn, không expose ra client)
- **Tự động tạo** cả Auth user + Users table record
- Nếu lỗi → **Rollback** tự động

## Troubleshooting

### Lỗi: "command not found: supabase"
→ Chưa cài Supabase CLI, chạy: `npm install -g supabase`

### Lỗi: "Not logged in"
→ Chạy: `supabase login`

### Lỗi: "Project not found"
→ Check project ref đúng chưa: `gyttsftsqxapggejnnel`

### Test local trước khi deploy:
```bash
supabase functions serve create-user
```

Sau đó test ở `http://localhost:54321/functions/v1/create-user`

## Function URL

Sau khi deploy:
```
https://gyttsftsqxapggejnnel.supabase.co/functions/v1/create-user
```

Code đã update để gọi URL này tự động!
