-- ==============================================================================
-- MIGRATION 003: TÁCH ĐỊNH MỨC CẤP ĐỘ JOB THEO TỪNG BAN CHUYÊN MÔN
-- (TECHNICAL: Ban Kỹ Thuật | CONTENT: Ban Biên Tập / Content | LOGISTICS: Ban Hậu Cần)
-- Idempotent: có thể chạy lại nhiều lần an toàn trên Supabase SQL Editor.
-- ==============================================================================

begin;

-- 1. Bổ sung cột department cho bảng public.job_levels
alter table public.job_levels
  add column if not exists department text not null default 'TECHNICAL';

-- Chuẩn hóa dữ liệu cũ nếu có giá trị lạ
update public.job_levels
set department = 'TECHNICAL'
where department is null
   or upper(trim(department)) not in ('TECHNICAL', 'CONTENT', 'LOGISTICS');

update public.job_levels
set department = upper(trim(department));

-- Constraint kiểm tra giá trị department hợp lệ
alter table public.job_levels
  drop constraint if exists job_levels_department_check;

alter table public.job_levels
  add constraint job_levels_department_check
  check (department in ('TECHNICAL', 'CONTENT', 'LOGISTICS'));

-- Thay khóa unique (code) bằng composite unique (department, code)
alter table public.job_levels
  drop constraint if exists job_levels_code_key;

alter table public.job_levels
  drop constraint if exists job_levels_department_code_key;

alter table public.job_levels
  add constraint job_levels_department_code_key unique (department, code);

create index if not exists idx_job_levels_department_sort
  on public.job_levels (department, sort_order, code);

-- 2. Khởi tạo mặc định 3 bảng định mức (300k / 200k / 150k) — không ghi đè mức đã chỉnh
insert into public.job_levels (department, code, name, description, default_pay, color, icon, sort_order, is_active) values
  -- Ban Kỹ Thuật
  ('TECHNICAL', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao', 300000, 'gold', '⭐', 1, true),
  ('TECHNICAL', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ', 200000, 'blue', '🔷', 2, true),
  ('TECHNICAL', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn', 150000, 'default', '⚪', 3, true),
  -- Ban Biên Tập / Content
  ('CONTENT',   'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Kịch bản, biên tập, dẫn chương trình (MC) sự kiện lớn cấp trường, Talkshow', 300000, 'gold', '⭐', 1, true),
  ('CONTENT',   'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Nội dung truyền thông, bài viết, kịch bản hoạt động khoa / CLB định kỳ', 200000, 'blue', '🔷', 2, true),
  ('CONTENT',   'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ biên tập nhanh, viết tin bài ngắn, tác nghiệp hỗ trợ nội dung', 150000, 'default', '⚪', 3, true),
  -- Ban Hậu Cần
  ('LOGISTICS', 'LEVEL_1', 'Level 1 (Sự kiện chính / Ưu tiên cao)', 'Điều phối hiện trường, hậu cần sản xuất cho sự kiện quy mô lớn cấp trường', 300000, 'gold', '⭐', 1, true),
  ('LOGISTICS', 'LEVEL_2', 'Level 2 (Tiêu chuẩn / Phổ thông)',       'Hỗ trợ chuẩn bị đạo cụ, hậu cần chương trình định kỳ khoa / CLB', 200000, 'blue', '🔷', 2, true),
  ('LOGISTICS', 'OTHER',   'Khác / Sự kiện bổ sung',                 'Hỗ trợ hậu cần ngắn hạn, vận chuyển / bàn giao thiết bị & đạo cụ', 150000, 'default', '⚪', 3, true)
on conflict (department, code) do nothing;

-- 3. Helper chuẩn hóa tên Ban / Vai trò về 1 trong 3 mã bảng định mức
create or replace function public.resolve_job_level_department(
  p_department text,
  p_fallback_role text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_dept text := upper(trim(coalesce(p_department, '')));
  v_role text := upper(trim(coalesce(p_fallback_role, '')));
begin
  if v_dept in ('TECHNICAL', 'CONTENT', 'LOGISTICS') then
    return v_dept;
  end if;

  if v_role = 'CONTENT'
     or v_role = 'MC'
     or v_role like '%CONTENT%'
     or v_role like '%BIÊN TẬP%'
     or v_role like '%BIEN TAP%'
     or v_role like '%NỘI DUNG%'
     or v_role like '%NOI DUNG%'
     or v_role like '%KỊCH BẢN%'
     or v_role like '%KICH BAN%'
     or v_role like '%HOST%' then
    return 'CONTENT';
  end if;

  if v_role = 'LOGISTICS'
     or v_role like '%HẬU CẦN%'
     or v_role like '%HAU CAN%'
     or v_role like '%SẢN XUẤT%'
     or v_role like '%SAN XUAT%' then
    return 'LOGISTICS';
  end if;

  return 'TECHNICAL';
end;
$$;

-- 4. Cập nhật hàm tính thù lao tự động theo (department, level) + 15% máy cá nhân
create or replace function public.compute_assignment_daily_pay(
  p_job_id uuid,
  p_user_id uuid
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_level text;
  v_job_dept text;
  v_assign_role text;
  v_effective_dept text;
  v_base_rate numeric := null;
  v_has_personal boolean := false;
begin
  select j.level, j.department
  into v_level, v_job_dept
  from public.jobs j
  where j.id = p_job_id;

  select ja.role
  into v_assign_role
  from public.job_assignments ja
  where ja.job_id = p_job_id
    and ja.user_id = p_user_id
    and ja.is_active = true
  order by ja.created_at desc
  limit 1;

  v_effective_dept := public.resolve_job_level_department(v_job_dept, v_assign_role);

  -- 1. Ưu tiên lấy đúng đơn giá theo (department, level)
  select jl.default_pay into v_base_rate
  from public.job_levels jl
  where jl.code = v_level
    and jl.department = v_effective_dept
    and jl.is_active = true
  limit 1;

  -- 2. Fallback sang bảng TECHNICAL nếu cấp độ tùy chỉnh chỉ khai báo ở Kỹ Thuật
  if v_base_rate is null and v_effective_dept <> 'TECHNICAL' then
    select jl.default_pay into v_base_rate
    from public.job_levels jl
    where jl.code = v_level
      and jl.department = 'TECHNICAL'
      and jl.is_active = true
    limit 1;
  end if;

  -- 3. Fallback mặc định hệ thống
  if v_base_rate is null then
    v_base_rate := case v_level
      when 'LEVEL_1' then 300000
      when 'LEVEL_2' then 200000
      else 150000
    end;
  end if;

  select exists (
    select 1
    from public.device_assignments da
    left join public.devices d on d.id = da.device_id
    where da.job_id = p_job_id
      and da.operator_id = p_user_id
      and da.is_active = true
      and (da.ownership_type = 'PERSONAL' or d.ownership = 'PERSONAL')
  ) into v_has_personal;

  if v_has_personal then
    return round(v_base_rate * 1.15);
  end if;

  return v_base_rate;
end;
$$;

commit;
