alter table public.don_hang replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'don_hang'
  ) then
    alter publication supabase_realtime add table public.don_hang;
  end if;
end $$;
