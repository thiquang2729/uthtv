-- Bảng lưu câu nói custom của 3 thành viên Top 1 tháng trước (chỉ cho phép nhập 1 lần duy nhất mỗi kỳ/khối)
create table if not exists public.monthly_top_quotes (
  id uuid primary key default gen_random_uuid(),
  year integer not null,
  month integer not null check (month between 1 and 12),
  spec_code text not null check (spec_code in ('TECHNICAL', 'CONTENT', 'LOGISTICS')),
  user_id uuid not null references public.users (id) on delete cascade,
  quote text not null check (length(trim(quote)) > 0 and length(quote) <= 200),
  created_at timestamptz not null default now(),
  constraint monthly_top_quotes_period_spec_unique unique (year, month, spec_code)
);

create index if not exists idx_monthly_top_quotes_period
  on public.monthly_top_quotes (year, month);

alter table public.monthly_top_quotes enable row level security;

drop policy if exists "allow_read_monthly_top_quotes" on public.monthly_top_quotes;
create policy "allow_read_monthly_top_quotes"
  on public.monthly_top_quotes
  for select
  to authenticated
  using (true);

drop policy if exists "allow_insert_own_monthly_top_quote_once" on public.monthly_top_quotes;
create policy "allow_insert_own_monthly_top_quote_once"
  on public.monthly_top_quotes
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- Cố tình KHÔNG tạo policy UPDATE / DELETE để đảm bảo câu nói chỉ được nhập 1 lần duy nhất
