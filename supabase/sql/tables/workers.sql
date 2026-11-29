create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null default '',
  worker_type text not null check (worker_type in ('salaried', 'task')),
  position text,
  specialty text,
  monthly_salary numeric(12,2) check (monthly_salary is null or monthly_salary > 0),
  is_active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workers_salaried_fields_chk check (
    (worker_type = 'salaried' and monthly_salary is not null)
    or (worker_type = 'task' and monthly_salary is null)
  )
);

create index if not exists workers_worker_type_idx on public.workers (worker_type);
create index if not exists workers_is_active_idx on public.workers (is_active);

alter table public.workers enable row level security;
revoke all on table public.workers from anon, authenticated;
grant select, insert, update, delete on table public.workers to service_role;
