-- Run once in the Supabase SQL editor.
create table public.cases (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) < 200000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.cases enable row level security;

-- Signed-out visitors get nothing; signed-in users reach only their own rows.
revoke all on public.cases from anon, authenticated;
grant select, insert, update, delete on public.cases to authenticated;

create policy "own cases" on public.cases for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
