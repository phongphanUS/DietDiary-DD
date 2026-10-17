-- Apply once to a NEW DietDiary Supabase project using SQL Editor or migrations.
-- No sample food, public signup permission, or Storage bucket is created.
begin;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

create table app_private.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
revoke all on app_private.members from public, anon, authenticated;
alter table app_private.members enable row level security;

create function app_private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app_private.members where user_id = (select auth.uid())
  );
$$;
revoke all on function app_private.is_member() from public, anon;
grant execute on function app_private.is_member() to authenticated;

-- Expose only the caller's membership status, never the membership list.
create function public.can_use_dietdiary() returns boolean
language sql stable security invoker set search_path = '' as $$
  select app_private.is_member();
$$;
revoke all on function public.can_use_dietdiary() from public, anon;
grant execute on function public.can_use_dietdiary() to authenticated;

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  basis_quantity numeric not null check (basis_quantity > 0 and basis_quantity <= 1000000),
  basis_unit text not null check (basis_unit in ('g', 'ml', 'serving')),
  serving_label text not null default '' check (length(serving_label) <= 100),
  kcal numeric not null check (kcal between 0 and 1000000000),
  protein_g numeric not null check (protein_g between 0 and 1000000000),
  carbs_g numeric not null check (carbs_g between 0 and 1000000000),
  fat_g numeric not null check (fat_g between 0 and 1000000000),
  description text not null default '' check (length(description) <= 10000),
  icon text not null default 'leaf' check (icon in ('egg','noodles','meat','bun','milk','leaf')),
  source_kind text not null default 'manual' check (source_kind in ('manual','estimate-demo')),
  archived boolean not null default false,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  check (basis_unit <> 'serving' or length(btrim(serving_label)) > 0)
);

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  food_id uuid not null,
  diary_date date not null,
  quantity numeric not null check (quantity > 0 and quantity <= 1000000),
  snapshot jsonb not null,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, food_id) references public.foods(user_id, id)
);
create index diary_entries_user_date on public.diary_entries(user_id, diary_date);

create table public.nutrition_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  effective_from date not null,
  kcal numeric not null check (kcal > 0 and kcal <= 1000000000),
  protein_g numeric not null check (protein_g between 0 and 1000000000),
  carbs_g numeric not null check (carbs_g between 0 and 1000000000),
  fat_g numeric not null check (fat_g between 0 and 1000000000),
  kcal_mode text not null check (kcal_mode in ('derived','explicit')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, effective_from)
);

-- Database generates immutable diary snapshots; the caller cannot invent a
-- snapshot, use another user's food, or rewrite history when editing quantity.
create function app_private.entry_snapshot() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare f public.foods%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into f from public.foods
      where id = new.food_id and user_id = new.user_id and not archived;
    if not found then
      raise exception 'Food unavailable or not owned by caller' using errcode = '42501';
    end if;
    new.snapshot := jsonb_build_object(
      'id', f.id, 'name', f.name,
      'basisQuantity', f.basis_quantity, 'basisUnit', f.basis_unit,
      'servingLabel', f.serving_label,
      'nutrition', jsonb_build_object('kcal',f.kcal,'protein',f.protein_g,'carbs',f.carbs_g,'fat',f.fat_g),
      'description', f.description, 'icon', f.icon,
      'source', f.source_kind, 'archived', false
    );
  else
    if new.food_id is distinct from old.food_id then
      raise exception 'Changing diary food requires a new entry';
    end if;
    new.snapshot := old.snapshot;
  end if;
  return new;
end;
$$;
revoke all on function app_private.entry_snapshot() from public, anon, authenticated;
create trigger diary_snapshot before insert or update on public.diary_entries
for each row execute function app_private.entry_snapshot();

create function app_private.target_kcal() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.kcal_mode = 'derived' then
    new.kcal := 4 * new.protein_g + 4 * new.carbs_g + 9 * new.fat_g;
  end if;
  return new;
end;
$$;
revoke all on function app_private.target_kcal() from public, anon, authenticated;
create trigger target_kcal before insert or update on public.nutrition_targets
for each row execute function app_private.target_kcal();

create function app_private.row_metadata() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
  else
    if new.user_id is distinct from old.user_id then
      raise exception 'Ownership cannot change' using errcode = '42501';
    end if;
    new.version := old.version + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function app_private.row_metadata() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','foods','diary_entries','nutrition_targets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format(
      'create policy owned_member on public.%I for all to authenticated
       using ((select auth.uid()) = user_id and (select app_private.is_member()))
       with check ((select auth.uid()) = user_id and (select app_private.is_member()))', t);
    execute format('create trigger row_metadata before insert or update on public.%I
      for each row execute function app_private.row_metadata()', t);
  end loop;
end;
$$;

-- Column grants prevent forged versions, ownership changes, and snapshot edits.
grant update (timezone) on public.profiles to authenticated;
grant update (name, basis_quantity, basis_unit, serving_label, kcal, protein_g,
  carbs_g, fat_g, description, icon, source_kind, archived) on public.foods to authenticated;
grant update (diary_date, quantity) on public.diary_entries to authenticated;
grant delete on public.diary_entries to authenticated;
grant update (effective_from, kcal, protein_g, carbs_g, fat_g, kcal_mode)
  on public.nutrition_targets to authenticated;

commit;
