-- Run once in the Supabase SQL editor, after sharing-2.sql. Only adds things; existing cases are not touched.
-- Paid membership: anyone may sign up and browse, only members may save cases or share days.
-- A colleague who only receives shared days needs no membership.

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  until date, -- null = no end date
  created_at timestamptz not null default now()
);
create table if not exists public.join_requests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payer text not null check (length(payer) between 2 and 80), -- name shown on the CliQ transfer
  declined boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.admins (user_id uuid primary key references auth.users (id) on delete cascade);

-- No direct access for anyone: everything goes through the functions below.
alter table public.members enable row level security;
alter table public.join_requests enable row level security;
alter table public.admins enable row level security;
revoke all on public.members, public.join_requests, public.admins from anon, authenticated;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid() and (until is null or until >= current_date)) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create or replace function public.membership() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('active', public.is_member(), 'admin', public.is_admin(),
    'requested', exists (select 1 from public.join_requests where user_id = auth.uid() and not declined),
    'declined', exists (select 1 from public.join_requests where user_id = auth.uid() and declined)) $$;

create or replace function public.request_join(p_payer text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(trim(coalesce(p_payer, ''))) not between 2 and 80 then raise exception 'bad_input'; end if;
  insert into public.join_requests (user_id, payer) values (auth.uid(), trim(p_payer))
  on conflict (user_id) do update set payer = excluded.payer, declined = false, created_at = now();
end $$;

create or replace function public.list_join_requests() returns table (user_id uuid, email text, name text, payer text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select r.user_id, u.email::text, trim(coalesce(p.title, '') || ' ' || coalesce(p.name, '')), r.payer, r.created_at
    from public.join_requests r join auth.users u on u.id = r.user_id left join public.profiles p on p.user_id = r.user_id
    where not r.declined order by r.created_at;
end $$;

create or replace function public.activate_member(p_user uuid, p_until date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.join_requests where user_id = p_user and not declined;
  if not found then raise exception 'no_request'; end if;
  insert into public.members (user_id, until) values (p_user, p_until)
  on conflict (user_id) do update set until = excluded.until;
end $$;

create or replace function public.decline_request(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.join_requests set declined = true where user_id = p_user and not declined;
  if not found then raise exception 'no_request'; end if;
end $$;

-- Restrictive: these apply on top of the "own cases" rule. Reading and deleting one's own cases stays possible.
drop policy if exists "only members add cases" on public.cases;
create policy "only members add cases" on public.cases as restrictive for insert to authenticated
  with check ((select public.is_member()));
drop policy if exists "only members change cases" on public.cases;
create policy "only members change cases" on public.cases as restrictive for update to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

create or replace function public.shares_need_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'not_member'; end if;
  return new;
end $$;
drop trigger if exists shares_need_member on public.shares;
create trigger shares_need_member before insert on public.shares for each row execute function public.shares_need_member();

revoke all on function public.is_member(), public.is_admin(), public.membership(), public.request_join(text),
  public.list_join_requests(), public.activate_member(uuid, date), public.decline_request(uuid), public.shares_need_member() from public, anon, authenticated;
grant execute on function public.is_member(), public.membership(), public.request_join(text),
  public.list_join_requests(), public.activate_member(uuid, date), public.decline_request(uuid) to authenticated;

-- Everyone who already has an account stays active, free, with no end date.
insert into public.members (user_id) select id from auth.users on conflict do nothing;
-- Then, by hand (not in this public file): insert into public.admins select id from auth.users where email = '...';
