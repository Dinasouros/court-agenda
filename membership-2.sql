-- Run once in the Supabase SQL editor, after membership.sql. Only adds things; cases are not touched.
-- Optional picture of the transfer with a join request. Only admins can open it; it is deleted once the request is resolved.

alter table public.join_requests add column if not exists proof text
  check (length(proof) <= 900000 and proof ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$');

create or replace function public.membership() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('active', public.is_member(), 'admin', public.is_admin(),
    'requested', exists (select 1 from public.join_requests where user_id = auth.uid() and not declined),
    'declined', exists (select 1 from public.join_requests where user_id = auth.uid() and declined),
    'proof', exists (select 1 from public.join_requests where user_id = auth.uid() and proof is not null)) $$;

create or replace function public.add_proof(p_proof text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_proof is null then raise exception 'bad_input'; end if;
  update public.join_requests set proof = p_proof where user_id = auth.uid() and not declined;
  if not found then raise exception 'no_request'; end if;
end $$;

create or replace function public.get_proof(p_user uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return (select proof from public.join_requests where user_id = p_user and not declined);
end $$;

drop function if exists public.list_join_requests();
create function public.list_join_requests() returns table (user_id uuid, email text, name text, payer text, created_at timestamptz, has_proof boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select r.user_id, u.email::text, trim(coalesce(p.title, '') || ' ' || coalesce(p.name, '')), r.payer, r.created_at, r.proof is not null
    from public.join_requests r join auth.users u on u.id = r.user_id left join public.profiles p on p.user_id = r.user_id
    where not r.declined order by r.created_at;
end $$;

create or replace function public.decline_request(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.join_requests set declined = true, proof = null where user_id = p_user and not declined;
  if not found then raise exception 'no_request'; end if;
end $$;

revoke all on function public.add_proof(text), public.get_proof(uuid), public.list_join_requests() from public, anon, authenticated;
grant execute on function public.add_proof(text), public.get_proof(uuid), public.list_join_requests() to authenticated;
