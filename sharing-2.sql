-- Run once in the Supabase SQL editor, after sharing.sql (already run on the live project).
-- Lets a share cover one court of that day instead of all courts. Only adds things; cases are not touched.

alter table public.shares add column if not exists court text not null default '' check (length(court) <= 120); -- '' = all courts
alter table public.shares drop constraint if exists shares_owner_colleague_day_key;
create unique index if not exists shares_owner_colleague_day_court on public.shares (owner, colleague, day, court);

drop policy if exists "cases on a shared day" on public.cases;
create policy "cases on a shared day" on public.cases for select to authenticated
  using (exists (select 1 from public.shares s
    where s.owner = cases.user_id and s.colleague = (select auth.uid())
      and (s.court = '' or cases.data ->> 'court' = s.court)
      and cases.data -> 'sessions' @> jsonb_build_array(jsonb_build_object('date', to_char(s.day, 'YYYY-MM-DD')))));

create or replace function public.share_day(p_email text, p_day date, p_court text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid; mail text := lower(trim(coalesce(p_email, '')));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_day is null or length(coalesce(p_court, '')) > 120 then raise exception 'bad_input'; end if;
  select id into v from auth.users where lower(email) = mail;
  if v is null then raise exception 'no_account'; end if;
  if v = me then raise exception 'self'; end if;
  insert into public.shares (owner, colleague, owner_email, colleague_email, day, court)
  values (me, v, coalesce((select lower(email) from auth.users where id = me), ''), mail, p_day, trim(coalesce(p_court, '')))
  on conflict (owner, colleague, day, court) do nothing;
end $$;

create or replace function public.share_day(p_email text, p_day date) returns void
language sql security invoker set search_path = '' as $$ select public.share_day(p_email, p_day, '') $$;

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
       and (s.court = '' or c.data ->> 'court' = s.court)
       and c.data -> 'sessions' @> jsonb_build_array(jsonb_build_object('date', to_char(s.day, 'YYYY-MM-DD'))))
  returning c.data into r;
  if r is null then raise exception 'not_shared'; end if;
  return r;
end $$;

revoke all on function public.share_day(text, date, text) from public, anon;
revoke all on function public.share_day(text, date) from public, anon;
grant execute on function public.share_day(text, date, text) to authenticated;
grant execute on function public.share_day(text, date) to authenticated;
