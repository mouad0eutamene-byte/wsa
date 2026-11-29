-- Minimal fix when Devis tables already exist but Data API roles lack grants.
grant select, insert, update, delete on table public.opening_models to service_role;
grant select, insert, update, delete on table public.kitchen_pricing to service_role;
grant select, insert, update, delete on table public.quotes to service_role;
grant select, insert, update, delete on table public.quote_lines to service_role;
grant select, insert, update, delete on table public.devis_price_settings to service_role;
grant select, insert, update, delete on table public.glass_categories to service_role;

alter table public.opening_models enable row level security;
alter table public.kitchen_pricing enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.devis_price_settings enable row level security;
alter table public.glass_categories enable row level security;

revoke all on table public.opening_models from anon, authenticated;
revoke all on table public.kitchen_pricing from anon, authenticated;
revoke all on table public.quotes from anon, authenticated;
revoke all on table public.quote_lines from anon, authenticated;
revoke all on table public.devis_price_settings from anon, authenticated;
revoke all on table public.glass_categories from anon, authenticated;

notify pgrst, 'reload schema';
