-- Bật Supabase Realtime (postgres_changes) cho bảng jobs và job_assignments phục vụ Bảng Xếp Hạng Realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'jobs'
    ) then
      alter publication supabase_realtime add table public.jobs;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'job_assignments'
    ) then
      alter publication supabase_realtime add table public.job_assignments;
    end if;
  end if;
end $$;
