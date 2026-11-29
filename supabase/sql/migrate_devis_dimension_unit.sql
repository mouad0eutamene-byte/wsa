-- Add workshop rule: enter devis dimensions in meters or centimeters.
-- Storage and pricing remain in meters; this only affects input/display.

alter table public.devis_price_settings
  add column if not exists dimension_unit text;

update public.devis_price_settings
set dimension_unit = 'm'
where dimension_unit is null or dimension_unit not in ('m', 'cm');

alter table public.devis_price_settings
  alter column dimension_unit set default 'm';

alter table public.devis_price_settings
  alter column dimension_unit set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'devis_price_settings_dimension_unit_check'
      and conrelid = 'public.devis_price_settings'::regclass
  ) then
    alter table public.devis_price_settings
      add constraint devis_price_settings_dimension_unit_check
      check (dimension_unit in ('m', 'cm'));
  end if;
end $$;
