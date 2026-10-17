-- All signed-in Google accounts may use their own data, without manual approval.
-- Keep the legacy membership table intact; it no longer grants app access.
begin;

create function app_private.is_google_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities
    where user_id = (select auth.uid()) and provider = 'google'
  );
$$;
revoke all on function app_private.is_google_user() from public, anon;
grant execute on function app_private.is_google_user() to authenticated;

create or replace function public.can_use_dietdiary() returns boolean
language sql stable security invoker set search_path = '' as $$
  select app_private.is_google_user();
$$;
revoke all on function public.can_use_dietdiary() from public, anon;
grant execute on function public.can_use_dietdiary() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','foods','diary_entries','nutrition_targets'] loop
    execute format('drop policy owned_member on public.%I', t);
    execute format(
      'create policy owned_google_user on public.%I for all to authenticated
       using ((select auth.uid()) = user_id and (select app_private.is_google_user()))
       with check ((select auth.uid()) = user_id and (select app_private.is_google_user()))', t);
  end loop;
end;
$$;

commit;
