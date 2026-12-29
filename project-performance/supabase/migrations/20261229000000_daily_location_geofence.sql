create table if not exists public.daily_location_settings (
  id integer primary key check (id = 1),
  location_name text not null default 'Kantor',
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  radius_meters integer not null check (radius_meters > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.daily_location_settings enable row level security;

grant select, insert, update on public.daily_location_settings to authenticated;

drop policy if exists "Authenticated users can read daily location" on public.daily_location_settings;
create policy "Authenticated users can read daily location"
  on public.daily_location_settings
  for select
  to authenticated
  using (true);

drop policy if exists "Supervisors can insert daily location" on public.daily_location_settings;
create policy "Supervisors can insert daily location"
  on public.daily_location_settings
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.employees
      where employees.user_id = auth.uid()
        and regexp_replace(upper(coalesce(employees.employee_position, '')), '[^A-Z]', '', 'g') = 'SUPERVISOR'
    )
  );

drop policy if exists "Supervisors can update daily location" on public.daily_location_settings;
create policy "Supervisors can update daily location"
  on public.daily_location_settings
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.employees
      where employees.user_id = auth.uid()
        and regexp_replace(upper(coalesce(employees.employee_position, '')), '[^A-Z]', '', 'g') = 'SUPERVISOR'
    )
  )
  with check (
    exists (
      select 1
      from public.employees
      where employees.user_id = auth.uid()
        and regexp_replace(upper(coalesce(employees.employee_position, '')), '[^A-Z]', '', 'g') = 'SUPERVISOR'
    )
  );

alter table public.daily_report_office
  add column if not exists submitted_latitude double precision,
  add column if not exists submitted_longitude double precision,
  add column if not exists location_distance_meters integer,
  add column if not exists location_accuracy_meters integer;

alter table public.field_daily_reports
  add column if not exists submitted_latitude double precision,
  add column if not exists submitted_longitude double precision,
  add column if not exists location_distance_meters integer,
  add column if not exists location_accuracy_meters integer;
