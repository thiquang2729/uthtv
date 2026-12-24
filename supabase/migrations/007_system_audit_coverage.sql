-- ==============================================================================
-- MIGRATION 007: MỞ RỘNG ĐỘ PHỦ AUDIT TRIGGER TOÀN DATABASE, REALTIME & RPC HEALTH
-- Idempotent & non-destructive: an toàn chạy trực tiếp trên Supabase SQL Editor.
-- Mục tiêu:
--   1. Mở rộng trigger ghi log INSERT/UPDATE/DELETE sang 6 bảng cấu hình/phụ còn lại
--      (job_levels, user_feedbacks, monthly_top_quotes, banks, specializations,
--       device_categories) — nâng tổng độ phủ lên 18 bảng toàn hệ thống.
--   2. Bật Supabase Realtime cho bảng public.audit_logs để màn hình Kiểm Toán Hệ Thống
--      nhận thông báo biến động dữ liệu tức thời.
--   3. Bổ sung RPC get_system_audit_health() (chỉ SUPER_ADMIN) trả về trạng thái RLS,
--      độ phủ trigger audit và trạng thái triển khai các migration bảo mật 005/006/007.
-- ==============================================================================

begin;

-- 1. Gắn trigger log_system_audit() cho 6 bảng còn lại (an toàn nếu bảng tồn tại)
do $$
declare
  v_tbl text;
  v_tables text[] := array[
    'job_levels',
    'user_feedbacks',
    'monthly_top_quotes',
    'banks',
    'specializations',
    'device_categories'
  ];
begin
  foreach v_tbl in array v_tables loop
    if to_regclass('public.' || v_tbl) is not null then
      execute format('drop trigger if exists trg_audit_%I on public.%I;', v_tbl, v_tbl);
      execute format(
        'create trigger trg_audit_%I after insert or update or delete on public.%I for each row execute function public.log_system_audit();',
        v_tbl,
        v_tbl
      );
    end if;
  end loop;
end;
$$;

-- 2. Bật Supabase Realtime cho public.audit_logs
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'audit_logs'
     ) then
    alter publication supabase_realtime add table public.audit_logs;
  end if;
exception
  when duplicate_object then null;
  when insufficient_privilege then null;
end;
$$;

-- 3. RPC kiểm tra sức khỏe bảo mật & độ phủ Audit cho SUPER_ADMIN (Read-only)
create or replace function public.get_system_audit_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tables_total integer := 0;
  v_tables_rls_enabled integer := 0;
  v_tables_without_rls text[] := '{}';
  v_audited_tables text[] := '{}';
  v_total_logs bigint := 0;
  v_last_24h bigint := 0;
  v_last_7d bigint := 0;
  v_inserts_7d bigint := 0;
  v_updates_7d bigint := 0;
  v_deletes_7d bigint := 0;
begin
  if not public.is_super_admin() then
    raise exception 'Chỉ tài khoản Thống Trị (Super Admin) mới có quyền kiểm toán sức khỏe hệ thống!'
      using errcode = '42501';
  end if;

  select
    count(*)::integer,
    count(*) filter (where c.relrowsecurity)::integer,
    coalesce(
      array_agg(c.relname::text order by c.relname) filter (where not c.relrowsecurity),
      '{}'
    )
  into v_tables_total, v_tables_rls_enabled, v_tables_without_rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r';

  select coalesce(array_agg(distinct c.relname::text order by c.relname::text), '{}')
  into v_audited_tables
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
  where n.nspname = 'public'
    and not t.tgisinternal
    and p.proname = 'log_system_audit';

  select
    count(*),
    count(*) filter (where created_at >= now() - interval '24 hours'),
    count(*) filter (where created_at >= now() - interval '7 days'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'CREATE_%'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'UPDATE_%'),
    count(*) filter (where created_at >= now() - interval '7 days' and upper(action) like 'DELETE_%')
  into
    v_total_logs,
    v_last_24h,
    v_last_7d,
    v_inserts_7d,
    v_updates_7d,
    v_deletes_7d
  from public.audit_logs
  where is_active = true
    and action <> 'INIT_SYSTEM';

  return jsonb_build_object(
    'checked_at', now(),
    'tables_total', v_tables_total,
    'tables_rls_enabled', v_tables_rls_enabled,
    'tables_without_rls', to_jsonb(v_tables_without_rls),
    'audited_tables', to_jsonb(v_audited_tables),
    'migrations', jsonb_build_object(
      'migration_005_rpc_pays', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_visible_assignment_pays'
      ),
      'migration_005_safe_proof', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'is_safe_proof_url'
      ),
      'migration_005_close_expired', exists (
        select 1 from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'close_expired_device_assignment'
      ),
      'migration_006_admin_feedback_policy', exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'user_feedbacks'
          and policyname = 'allow_select_own_or_admin_feedbacks'
      ),
      'migration_007_audit_realtime', exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'audit_logs'
      )
    ),
    'audit_counts', jsonb_build_object(
      'total', v_total_logs,
      'last_24h', v_last_24h,
      'last_7d', v_last_7d,
      'inserts_7d', v_inserts_7d,
      'updates_7d', v_updates_7d,
      'deletes_7d', v_deletes_7d
    )
  );
end;
$$;

revoke execute on function public.get_system_audit_health() from public, anon;
grant execute on function public.get_system_audit_health() to authenticated;

-- 4. Đồng bộ logic xác định Top 1 của 3 ban (Kỹ Thuật, Biên Tập, Hậu Cần) với client
create or replace function public.resolve_honor_spec_code(
  p_role text,
  p_role_title text default null,
  p_job_department text default null,
  p_user_department text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_job_dept text := upper(trim(coalesce(p_job_department, '')));
  v_val text;
  i integer;
  v_candidates text[] := array[
    coalesce(p_role, ''),
    coalesce(p_role_title, ''),
    split_part(coalesce(p_user_department, ''), ',', 1)
  ];
begin
  -- Ưu tiên Ban phụ trách cụ thể của Job (TECHNICAL / CONTENT / LOGISTICS)
  if v_job_dept in ('TECHNICAL', 'CONTENT', 'LOGISTICS') then
    return v_job_dept;
  end if;

  for i in 1..3 loop
    v_val := upper(trim(v_candidates[i]));
    if v_val = '' or v_val = 'ALL' then
      continue;
    end if;

    if v_val in ('CONTENT', 'MC')
       or v_val like '%MC%'
       or v_val like '%BIÊN TẬP%'
       or v_val like '%BIEN TAP%'
       or v_val like '%NỘI DUNG%'
       or v_val like '%NOI DUNG%'
       or v_val like '%KỊCH BẢN%'
       or v_val like '%KICH BAN%'
       or v_val like '%DẪN%'
       or v_val like '%DAN%'
       or v_val like '%HOST%' then
      return 'CONTENT';
    end if;

    if v_val in ('TECHNICAL', 'DESIGN')
       or v_val like '%QUAY%'
       or v_val like '%DỰNG%'
       or v_val like '%QUAY DUNG%'
       or v_val like '%DUNG CLIP%'
       or v_val like '%DUNG VIDEO%'
       or v_val like '%DUNG PHIM%'
       or v_val like '%KỸ THUẬT%'
       or v_val like '%KY THUAT%'
       or v_val like '%CAMERA%'
       or v_val like '%THIẾT KẾ%'
       or v_val like '%THIET KE%'
       or v_val like '%ĐỒ HỌA%'
       or v_val like '%DO HOA%'
       or v_val like '%POSTER%'
       or v_val like '%BANNER%' then
      return 'TECHNICAL';
    end if;

    if v_val = 'LOGISTICS'
       or v_val like '%HẬU CẦN%'
       or v_val like '%HAU CAN%'
       or v_val like '%SẢN XUẤT%'
       or v_val like '%SAN XUAT%'
       or v_val like '%ĐẠO CỤ%'
       or v_val like '%DAO CU%' then
      return 'LOGISTICS';
    end if;
  end loop;

  return 'OTHER';
end;
$$;

create or replace function public.guard_monthly_top_quote_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner_id uuid;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.user_id <> auth.uid() then
    raise exception 'Bạn chỉ có thể lưu câu nói dấu ấn cho chính tài khoản của mình!' using errcode = '42501';
  end if;

  with spec_stats as (
    select
      ja.user_id,
      count(*) filter (
        where ja.status <> 'REJECTED'
          and (
            upper(coalesce(ja.status, '')) in ('APPROVED', 'COMPLETED')
            or ja.completed_at is not null
            or upper(coalesce(j.status, '')) = 'COMPLETED'
          )
      ) as completed_jobs,
      count(*) filter (where ja.status <> 'REJECTED') as total_jobs
    from public.job_assignments ja
    join public.jobs j on j.id = ja.job_id
    left join public.users u on u.id = ja.user_id
    where ja.is_active = true
      and j.is_active = true
      and extract(year from j.date)::integer = new.year
      and extract(month from j.date)::integer = new.month
      and public.resolve_honor_spec_code(ja.role, ja.role_title, j.department, u.department) = new.spec_code
    group by ja.user_id
  )
  select ss.user_id
  into v_winner_id
  from spec_stats ss
  left join public.users u on u.id = ss.user_id
  where ss.completed_jobs > 0
  order by
    ss.completed_jobs desc,
    (ss.completed_jobs::numeric / nullif(ss.total_jobs, 0)) desc,
    coalesce(u.name, '') asc
  limit 1;

  if v_winner_id is null or v_winner_id <> new.user_id then
    raise exception 'Chỉ thành viên đạt Top 1 của Ban này trong kỳ vinh danh mới có quyền lưu câu nói dấu ấn!' using errcode = '42501';
  end if;

  return new;
end;
$$;

commit;

notify pgrst, 'reload schema';
