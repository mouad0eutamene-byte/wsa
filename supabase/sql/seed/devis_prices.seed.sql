insert into public.devis_price_settings (
  bar_price,
  panel_price_per_m2,
  volet_price_per_m2,
  kitchen_bottom_price,
  kitchen_top_price,
  kitchen_doubleur_price,
  dimension_unit
)
select 1350, 4600, 4500, 35000, 30000, 15000, 'm'
where not exists (select 1 from public.devis_price_settings);

insert into public.glass_categories (key, name_ar, price_per_m2, sort_order)
values
  ('simple', 'زجاج عادي', 1500, 1),
  ('double', 'زجاج مزدوج', 2500, 2),
  ('frosted', 'زجاج صقيل', 2000, 3),
  ('tinted', 'زجاج ملون', 2200, 4)
on conflict (key) do update
set
  name_ar = excluded.name_ar,
  price_per_m2 = excluded.price_per_m2,
  sort_order = excluded.sort_order,
  updated_at = now();
