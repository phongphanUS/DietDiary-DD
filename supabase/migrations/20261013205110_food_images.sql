-- Run after initial and allow_google_accounts; do not replay the legacy files.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food-images', 'food-images', false, 524288, array['image/jpeg']);

alter table public.foods add column photo_path text;
alter table public.foods add constraint owned_food_photo_path check (
  photo_path is null or (
    photo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and split_part(photo_path, '/', 1) = user_id::text
    and split_part(photo_path, '/', 2) = id::text
  )
);
grant update (photo_path) on public.foods to authenticated;

create policy food_images_read on storage.objects for select to authenticated
using (
  bucket_id = 'food-images'
  and (select app_private.is_google_user())
  and split_part(name, '/', 1) = (select auth.uid())::text
);
create policy food_images_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'food-images'
  and (select app_private.is_google_user())
  and split_part(name, '/', 1) = (select auth.uid())::text
  and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
);
-- Images are immutable: replace by uploading a new path, not overwriting.
-- Delete only after the database stops referencing the old image.
create policy food_images_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'food-images'
  and (select app_private.is_google_user())
  and split_part(name, '/', 1) = (select auth.uid())::text
  and not exists (select 1 from public.foods f where f.user_id = (select auth.uid()) and f.photo_path = storage.objects.name)
);

create function app_private.food_photo_reference() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.photo_path is not null and (tg_op = 'INSERT' or new.photo_path is distinct from old.photo_path) then
    if not exists (
      select 1 from storage.objects
      where bucket_id = 'food-images' and name = new.photo_path
    ) then
      raise exception 'Photo unavailable or not owned by caller' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function app_private.food_photo_reference() from public, anon, authenticated;
create trigger food_photo_reference before insert or update of photo_path on public.foods
for each row execute function app_private.food_photo_reference();

commit;
