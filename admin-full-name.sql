-- Run once in the Supabase SQL editor, after contact-phone.sql. Replaces one function; no table or case is touched.
-- profiles.name now holds only the first and family name (what colleagues may read). The four-part name is kept in
-- auth.users metadata ("full"), like the phone number, and only an admin sees it, in the join requests.

create or replace function public.list_join_requests() returns table (user_id uuid, email text, name text, payer text, created_at timestamptz, has_proof boolean, phone text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select r.user_id, u.email::text,
      trim(coalesce(p.title, '') || ' ' || coalesce(nullif(left(u.raw_user_meta_data ->> 'full', 80), ''), p.name, '')),
      r.payer, r.created_at, r.proof is not null, left(coalesce(u.raw_user_meta_data ->> 'phone', ''), 10)
    from public.join_requests r join auth.users u on u.id = r.user_id left join public.profiles p on p.user_id = r.user_id
    where not r.declined order by r.created_at;
end $$;
revoke all on function public.list_join_requests() from public, anon, authenticated;
grant execute on function public.list_join_requests() to authenticated;
