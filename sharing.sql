-- Run once in the Supabase SQL editor, after schema.sql. Only adds things; existing cases are not touched.
-- Account names, sharing a day's hearings with another registered lawyer, and his postponements.

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (length(name) <= 80),
  title text not null default '' check (length(title) <= 20),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  colleague uuid not null references auth.users (id) on delete cascade,
  owner_email text not null default '',
  colleague_email text not null default '',
  day date not null,
  created_at timestamptz not null default now(),
  unique (owner, colleague, day),
  check (owner <> colleague)
);
alter table public.shares enable row level security;
revoke all on public.shares from anon, authenticated;
grant select, delete on public.shares to authenticated;

create policy "see my shares" on public.shares for select to authenticated
  using ((select auth.uid()) in (owner, colleague));
create policy "owner stops a share" on public.shares for delete to authenticated
  using ((select auth.uid()) = owner);

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "profile of a share partner" on public.profiles for select to authenticated
  using (exists (select 1 from public.shares s
    where (s.owner = (select auth.uid()) and s.colleague = profiles.user_id)
       or (s.colleague = (select auth.uid()) and s.owner = profiles.user_id)));

-- The colleague may read (never change) the owner's cases that have a hearing on a shared day.
create policy "cases on a shared day" on public.cases for select to authenticated
  using (exists (select 1 from public.shares s
    where s.owner = cases.user_id and s.colleague = (select auth.uid())
      and cases.data -> 'sessions' @> jsonb_build_array(jsonb_build_object('date', to_char(s.day, 'YYYY-MM-DD')))));

create or replace function public.share_day(p_email text, p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid; mail text := lower(trim(coalesce(p_email, '')));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_day is null then raise exception 'bad_input'; end if;
  select id into v from auth.users where lower(email) = mail;
  if v is null then raise exception 'no_account'; end if;
  if v = me then raise exception 'self'; end if;
  insert into public.shares (owner, colleague, owner_email, colleague_email, day)
  values (me, v, coalesce((select lower(email) from auth.users where id = me), ''), mail, p_day)
  on conflict (owner, colleague, day) do nothing;
end $$;

create or replace function public.add_shared_session(p_owner uuid, p_case text, p_date date, p_time text, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); who text; r jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_date is null or length(coalesce(p_note, '')) > 300
     or coalesce(p_time, '') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception 'bad_input'; end if;
  select trim(title || ' ' || name) into who from public.profiles where user_id = me;
  if coalesce(who, '') = '' then select email into who from auth.users where id = me; end if;
  update public.cases c
     set data = jsonb_set(c.data, '{sessions}', coalesce(c.data -> 'sessions', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
           'date', to_char(p_date, 'YYYY-MM-DD'), 'time', coalesce(p_time, ''), 'note', coalesce(p_note, ''), 'naaba', false, 'by', coalesce(who, ''), 'byId', me))),
         updated_at = now()
   where c.user_id = p_owner and c.id = p_case
     and exists (select 1 from public.shares s where s.owner = p_owner and s.colleague = me
       and c.data -> 'sessions' @> jsonb_build_array(jsonb_build_object('date', to_char(s.day, 'YYYY-MM-DD'))))
  returning c.data into r;
  if r is null then raise exception 'not_shared'; end if;
  return r;
end $$;

revoke all on function public.share_day(text, date) from public, anon;
revoke all on function public.add_shared_session(uuid, text, date, text, text) from public, anon;
grant execute on function public.share_day(text, date) to authenticated;
grant execute on function public.add_shared_session(uuid, text, date, text, text) to authenticated;
