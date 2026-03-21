-- Passo 1: Tabelas principais
-- Execute este script primeiro no SQL Editor do Supabase

create extension if not exists "uuid-ossp";

-- Tabela de perfis (vinculada ao auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('embarcador', 'transportadora', 'motorista')),
  company text,
  created_at timestamptz not null default now()
);

-- Tabela de cargas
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

-- Tabela de propostas
create table if not exists public.proposals (
  id uuid primary key default uuid_generate_v4(),
  cargo_id uuid not null references public.cargos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value numeric not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

-- Função para incrementar contagem de propostas
create or replace function public.increment_proposal_count(cargo_id uuid)
returns void language sql security definer as $$
  update public.cargos set proposal_count = proposal_count + 1 where id = cargo_id;
$$;
