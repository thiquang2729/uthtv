# Fix: Lỗi Thêm Nhân Viên

## Vấn Đề
Không thể tạo user mới từ client vì:
- `supabase.auth.signUp()` với anon key chỉ cho phép user tự đăng ký
- Admin tạo user cần **service_role key** (không an toàn để public)

## Giải Pháp

### Option 1: Admin Tạo User Qua Supabase Dashboard (KHUYÊN DÙNG)

**Bước 1:** Vào Supabase Dashboard
- https://supabase.com/dashboard
- Chọn project `gyttsftsqxapggejnnel`

**Bước 2:** Tạo Auth User
- **Authentication** → **Users** → **Add user**
- Nhập email, password
- Check "Auto Confirm User"

**Bước 3:** Thêm vào users table
- **Table Editor** → **users** → **Insert row**
- Copy UUID từ Auth user
- Điền thông tin: name, email, role, department, base_salary, etc.

### Option 2: Tạo Supabase Edge Function (PHỨC TẠP HƠN)

Tạo serverless function với service_role key để tạo user.

**File:** `supabase/functions/create-user/index.ts`
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  const { email, password, userData } = await req.json()

  // Create auth user
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  })

  if (authError) {
    return new Response(JSON.stringify({ error: authError.message }), {
      status: 400
    })
  }

  // Insert into users table
  const { data, error } = await supabaseAdmin
    .from('users')
    .insert({
      id: authData.user.id,
      ...userData
    })
    .select()
    .single()

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400
    })
  }

  return new Response(JSON.stringify({ data }), {
    status: 200
  })
})
```

**Deploy:**
```bash
supabase functions deploy create-user
```

**Update client code:**
```typescript
createUser: async (userData: any) => {
  const response = await fetch(`${supabaseUrl}/functions/v1/create-user`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supabaseAnonKey}`
    },
    body: JSON.stringify({
      email: userData.email,
      password: userData.password || 'uth123456',
      userData: {
        name: userData.name,
        email: userData.email,
        role: userData.role,
        department: userData.department,
        phone: userData.phone,
        base_salary: userData.baseSalary || 0,
        bank_number: userData.bankNumber,
        bank_name: userData.bankName,
        bank_holder: userData.bankHolder,
        active: true
      }
    })
  });
  
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result.data;
}
```

### Option 3: Disable "Thêm Nhân Viên" (TẠM THỜI)

Ẩn nút "Thêm nhân viên" và hướng dẫn admin tạo qua Dashboard.

## Khuyến Nghị

Dùng **Option 1** (Dashboard) cho đơn giản. Ít khi thêm nhân viên nên không cần tự động hóa.

Nếu cần tự động → dùng **Option 2** (Edge Function).
