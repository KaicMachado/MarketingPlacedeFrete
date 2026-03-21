-- Passo 2: Row Level Security (RLS)
-- Execute este script depois do 01_tables.sql

alter table public.profiles enable row level security;
alter table public.cargos enable row level security;
alter table public.proposals enable row level security;

-- Policies para profiles
drop policy if exists "service_role_profiles" on public.profiles;
create policy "service_role_profiles"
  on public.profiles for all
  to service_role
  using (true) with check (true);

drop policy if exists "users_read_own_profile" on public.profiles;
create policy "users_read_own_profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Policies para cargos
drop policy if exists "service_role_cargos" on public.cargos;
create policy "service_role_cargos"
  on public.cargos for all
  to service_role
  using (true) with check (true);

drop policy if exists "anyone_read_cargos" on public.cargos;
create policy "anyone_read_cargos"
  on public.cargos for select
  to authenticated
  using (true);

-- Policies para proposals
drop policy if exists "service_role_proposals" on public.proposals;
create policy "service_role_proposals"
  on public.proposals for all
  to service_role
  using (true) with check (true);

drop policy if exists "users_read_proposals" on public.proposals;
create policy "users_read_proposals"
  on public.proposals for select
  to authenticated
  using (
    auth.uid() = user_id
    or auth.uid() in (select shipper_id from public.cargos where id = cargo_id)
  );
