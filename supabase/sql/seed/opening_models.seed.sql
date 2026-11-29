insert into public.opening_models (
  product_key,
  category,
  name,
  bars_along_width,
  bars_along_height,
  bar_price,
  infill_type,
  infill_price_per_m2,
  accessories_default
)
values
  ('window_1_sash', 'windows', 'نافذة ضلفة واحدة', 3, 4, 1350, 'glass', 1500, 0),
  ('window_2_sashes', 'windows', 'نافذة ضلفتين', 4, 6, 1350, 'glass', 1500, 0),
  ('sliding_2_sashes', 'windows', 'نافذة سحاب ضلفتين', 4, 5, 1450, 'glass', 1600, 0),
  ('sliding_3_4_sashes', 'windows', 'نافذة سحاب 3/4 ضلف', 6, 6, 1450, 'glass', 1600, 0),
  ('fixed_frame', 'windows', 'نافذة ثابتة', 2, 2, 1200, 'glass', 1400, 0),
  ('vasistas', 'windows', 'نافذة حمام / مطبخ (Vasistas)', 2, 3, 1300, 'glass', 1500, 0),
  ('door_1_leaf', 'doors', 'باب ضلفة واحدة', 4, 4, 1350, 'panel', 4600, 0),
  ('door_double', 'doors', 'باب ضلفتين', 5, 5, 1400, 'panel', 4600, 0),
  ('sliding_door', 'doors', 'باب سحاب / واجهة زجاجية', 5, 6, 1500, 'glass', 1800, 0),
  ('bathroom_door', 'doors', 'باب حمام / WC', 3, 4, 1250, 'panel', 3800, 0),
  ('shopfront', 'facades', 'واجهة محل تجاري', 6, 6, 1600, 'glass', 2000, 0),
  ('office_partition', 'facades', 'تقسيم مكاتب', 4, 5, 1400, 'glass', 1700, 0),
  ('shower_cabin', 'facades', 'كابينة دوش', 3, 4, 1500, 'glass', 2200, 0),
  ('roller_shutter', 'addons', 'ستار ألمنيوم (Volet roulant)', 2, 2, 1800, 'panel', 0, 0),
  ('mosquito_net', 'addons', 'ناموسية (Moustiquaire)', 2, 2, 900, 'panel', 0, 0),
  ('balustrade', 'addons', 'درابزين / بالكون', 3, 2, 1600, 'panel', 0, 0),
  ('alu_cupboard', 'addons', 'بلاكار ألمنيوم', 4, 4, 1500, 'panel', 3500, 0),
  ('louver_shutter', 'addons', 'شيش / كاسر شمس', 3, 3, 1400, 'panel', 0, 0)
on conflict (product_key) do update
set
  category = excluded.category,
  name = excluded.name,
  bars_along_width = excluded.bars_along_width,
  bars_along_height = excluded.bars_along_height,
  bar_price = excluded.bar_price,
  infill_type = excluded.infill_type,
  infill_price_per_m2 = excluded.infill_price_per_m2,
  accessories_default = excluded.accessories_default,
  updated_at = now();
