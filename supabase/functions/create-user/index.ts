import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin')?.trim() || ''
  let allowOrigin = '*'

  if (ALLOWED_ORIGINS.length > 0) {
    allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]
  } else if (origin && /^https?:\/\/(localhost(:\d+)?|127\.0\.0\.1(:\d+)?|[a-z0-9-]+\.vercel\.app|(www\.)?phuocem\.info)$/i.test(origin)) {
    allowOrigin = origin
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-uth-session',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

const VALID_ROLES = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'] as const
type ValidRole = typeof VALID_ROLES[number]

serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders, status: 200 })
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method Not Allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const authHeader = req.headers.get('Authorization') ?? ''

    if (!authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Yêu cầu đăng nhập để thực hiện thao tác này!' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const callerJwt = authHeader.replace('Bearer ', '').trim()

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // 1. Xác thực JWT người gọi
    const { data: callerAuth, error: callerAuthError } = await supabaseAdmin.auth.getUser(callerJwt)
    if (callerAuthError || !callerAuth?.user) {
      return new Response(
        JSON.stringify({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn!' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 2. Kiểm tra quyền & phiên đăng nhập duy nhất (SRS 2.4) của người gọi trong bảng public.users
    const reqSessionToken = req.headers.get('x-uth-session')?.trim() || ''
    const { data: callerProfile, error: callerProfileError } = await supabaseAdmin
      .from('users')
      .select('id, role, is_active, session_token, session_expires_at')
      .eq('id', callerAuth.user.id)
      .single()

    if (callerProfileError || !callerProfile || !callerProfile.is_active) {
      return new Response(
        JSON.stringify({ error: 'Tài khoản của bạn không tồn tại hoặc đã bị vô hiệu hóa!' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (
      callerProfile.session_token &&
      (!reqSessionToken || callerProfile.session_token !== reqSessionToken)
    ) {
      return new Response(
        JSON.stringify({ error: 'Phiên đăng nhập đã bị thay thế trên thiết bị khác. Vui lòng đăng nhập lại!' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (
      callerProfile.session_expires_at &&
      new Date(callerProfile.session_expires_at).getTime() <= Date.now()
    ) {
      return new Response(
        JSON.stringify({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (callerProfile.role !== 'SUPER_ADMIN' && callerProfile.role !== 'ADMIN') {
      return new Response(
        JSON.stringify({ error: 'Chỉ Ban Quản Lý (Admin) hoặc Thống Trị mới có quyền tạo nhân sự!' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 3. Kiểm tra dữ liệu đầu vào
    const { email, password, userData } = await req.json()
    const cleanEmail = String(email || '').trim().toLowerCase()
    const cleanName = String(userData?.name || '').trim()
    const targetRole: ValidRole = VALID_ROLES.includes(userData?.role) ? userData.role : 'EMPLOYEE'

    if (!cleanEmail || !cleanName) {
      return new Response(
        JSON.stringify({ error: 'Email và họ tên nhân sự là bắt buộc!' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return new Response(
        JSON.stringify({ error: 'Địa chỉ email không hợp lệ!' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!password || String(password).length < 6) {
      return new Response(
        JSON.stringify({ error: 'Mật khẩu phải có tối thiểu 6 ký tự!' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 4. Phân quyền cấp bậc: Chỉ SUPER_ADMIN mới được tạo tài khoản ADMIN hoặc SUPER_ADMIN
    if ((targetRole === 'SUPER_ADMIN' || targetRole === 'ADMIN') && callerProfile.role !== 'SUPER_ADMIN') {
      return new Response(
        JSON.stringify({ error: 'Chỉ Thống Trị (Super Admin) mới có quyền tạo tài khoản Quản Trị!' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 5. Tạo tài khoản trên Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: {
        name: cleanName,
      },
    })

    if (authError) {
      return new Response(
        JSON.stringify({ error: authError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 6. Tạo hồ sơ trên bảng public.users (sử dụng is_active theo schema mới)
    const { data, error } = await supabaseAdmin
      .from('users')
      .insert({
        id: authData.user.id,
        name: cleanName,
        email: cleanEmail,
        role: targetRole,
        department: userData.department || 'TECHNICAL',
        phone: userData.phone || null,
        zalo_url: userData.zaloUrl || null,
        base_salary: targetRole === 'SUPER_ADMIN' ? 0 : Math.max(0, Number(userData.baseSalary) || 0),
        bank_number: userData.bankNumber || null,
        bank_name: userData.bankName || null,
        bank_holder: userData.bankHolder || null,
        must_complete_onboarding: targetRole === 'EMPLOYEE',
        is_active: true,
      })
      .select()
      .single()

    if (error) {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id)

      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ data }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error?.message || 'Internal Server Error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
