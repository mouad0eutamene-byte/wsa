-- Migrate existing Devis schema to meters + catalog product keys.
-- Safe to re-run.

-- opening_models: add catalog columns
alter table public.opening_models
  add column if not exists product_key text,
  add column if not exists category text,
  add column if not exists accessories_default numeric(12,2) not null default 0;

-- Backfill legacy English names if product_key missing
update public.opening_models
set
  product_key = coalesce(product_key, 'legacy_' || replace(lower(name), ' ', '_')),
  category = coalesce(category, case
    when lower(name) like '%door%' or name like '%باب%' then 'doors'
    when lower(name) like '%window%' or name like '%نافذة%' then 'windows'
    else 'windows'
  end)
where product_key is null or category is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'opening_models_product_key_key'
  ) then
    alter table public.opening_models
      alter column product_key set not null;
    alter table public.opening_models
      add constraint opening_models_product_key_key unique (product_key);
  end if;
exception when others then
  null;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'opening_models_category_check'
  ) then
    alter table public.opening_models
      add constraint opening_models_category_check
      check (category in ('windows', 'doors', 'facades', 'addons'));
  end if;
exception when others then
  null;
end $$;

do $$
begin
  alter table public.opening_models drop constraint if exists opening_models_name_key;
exception when others then
  null;
end $$;

create index if not exists opening_models_category_idx on public.opening_models (category);

-- quote_lines: cm -> m (only if legacy cm columns still exist)
alter table public.quote_lines
  add column if not exists width_m numeric(12,3),
  add column if not exists height_m numeric(12,3);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'quote_lines' and column_name = 'width_cm'
  ) then
    update public.quote_lines
    set
      width_m = coalesce(width_m, case when width_cm is not null then width_cm / 100.0 else null end),
      height_m = coalesce(height_m, case when height_cm is not null then height_cm / 100.0 else null end)
    where width_m is null or height_m is null;

    alter table public.quote_lines drop column if exists width_cm;
    alter table public.quote_lines drop column if exists height_cm;
  end if;
end $$;

notify pgrst, 'reload schema';
