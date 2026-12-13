create table if not exists public.sujie_discount_counter (id integer primary key check (id=1), total bigint not null default 0);
insert into public.sujie_discount_counter(id) values(1) on conflict do nothing;
alter table public.sujie_discount_counter enable row level security;
create or replace function public.sujie_discount_count() returns bigint language sql security definer set search_path=public as $$ select total from public.sujie_discount_counter where id=1 $$;
create or replace function public.sujie_discount_copy() returns bigint language sql security definer set search_path=public as $$ update public.sujie_discount_counter set total=total+1 where id=1 returning total $$;
revoke all on function public.sujie_discount_count() from public;
revoke all on function public.sujie_discount_copy() from public;
grant execute on function public.sujie_discount_count() to anon, authenticated;
grant execute on function public.sujie_discount_copy() to anon, authenticated;

NOTIFY pgrst, 'reload schema';
SELECT public.sujie_discount_count();
