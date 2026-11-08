# Deploy Supabase Edge Function

## Bước 1: Cài Supabase CLI

### Windows (PowerShell):
```powershell
# Dùng scoop
scoop install supabase

# Hoặc dùng npm
npm install -g supabase
```

### Mac/Linux:
```bash
# Dùng Homebrew
brew install supabase/tap/supabase

# Hoặc dùng npm
npm install -g supabase
```

## Bước 2: Login Supabase

```bash
supabase login
```

Sẽ mở browser để login vào Supabase account.

## Bước 3: Link Project

```bash
supabase link --project-ref gyttsftsqxapggejnnel
```

## Bước 4: Deploy Edge Function

```bash
supabase functions deploy create-user
```

## Bước 5: Kiểm Tra Function URL

Sau khi deploy xong, function sẽ có URL:
```
https://gyttsftsqxapggejnnel.supabase.co/functions/v1/create-user
```

## Bước 6: Test Function

```bash
curl -X POST https://gyttsftsqxapggejnnel.supabase.co/functions/v1/create-user \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123456",
    "userData": {
      "name": "Test User",
      "role": "EMPLOYEE",
      "department": "TECHNICAL",
      "baseSalary": 5000000
    }
  }'
```

## Lưu Ý

- Edge Function cần **service_role key** (được set tự động bởi Supabase)
- Function có CORS enabled để gọi từ client
- Nếu tạo auth user thất bại → báo lỗi
- Nếu insert database thất bại → xóa auth user (rollback)

## Troubleshooting

### Lỗi: "command not found: supabase"
- Chưa cài Supabase CLI
- Chạy: `npm install -g supabase`

### Lỗi: "Not logged in"
- Chạy: `supabase login`

### Lỗi: "Project not found"
- Chạy: `supabase link --project-ref gyttsftsqxapggejnnel`

### Test local trước khi deploy:
```bash
supabase functions serve create-user
```

Sau đó test ở `http://localhost:54321/functions/v1/create-user`
