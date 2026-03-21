-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('embarcador', 'transportadora', 'motorista')),
  company text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Service role can do everything on profiles"
  on public.profiles for all
  using (true)
  with check (true);

-- Cargos table
create table if not exists public.cargos (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  origin text not null,
  destination text not null,
  value numeric not null,
  weight numeric not null,
  description text,
  image_url text,
  status text not null default 'open' check (status in ('open', 'assigned', 'delivered')),
  shipper_id uuid not null references auth.users(id) on delete cascade,
  proposal_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.cargos enable row level security;

create policy "Anyone can read open cargos"
  on public.cargos for select
  using (true);

create policy "Embarcadores can insert cargos"
  on public.cargos for insert
  with check (auth.uid() = shipper_id);

create policy "Embarcadores can update their own cargos"
  on public.cargos for update
  using (auth.uid() = shipper_id);

create policy "Service role full access on cargos"
  on public.cargos for all
  using (true)
  with check (true);

-- Proposals table
create table if not exists public.proposals (
  id uuid primary key default uuid_generate_v4(),
  cargo_id uuid not null references public.cargos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value numeric not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.proposals enable row level security;

create policy "Users can read proposals on their cargos or their own proposals"
  on public.proposals for select
  using (
    auth.uid() = user_id
    or auth.uid() in (select shipper_id from public.cargos where id = cargo_id)
  );

create policy "Transportadoras and motoristas can insert proposals"
  on public.proposals for insert
  with check (auth.uid() = user_id);

create policy "Service role full access on proposals"
  on public.proposals for all
  using (true)
  with check (true);

-- Function to increment proposal count
create or replace function public.increment_proposal_count(cargo_id uuid)
returns void
language sql
security definer
as $$
  update public.cargos
  set proposal_count = proposal_count + 1
  where id = cargo_id;
$$;

-- Storage bucket for cargo images
insert into storage.buckets (id, name, public)
values ('cargo-images', 'cargo-images', true)
on conflict (id) do nothing;

create policy "Anyone can view cargo images"
  on storage.objects for select
  using (bucket_id = 'cargo-images');

create policy "Authenticated users can upload cargo images"
  on storage.objects for insert
  with check (bucket_id = 'cargo-images' and auth.role() = 'authenticated');
