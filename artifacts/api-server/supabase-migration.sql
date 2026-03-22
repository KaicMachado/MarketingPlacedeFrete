-- =============================================
-- FreteFácil - Migração Supabase
-- Execute no SQL Editor do Supabase Dashboard
-- =============================================

-- Usuários
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('embarcador', 'transportadora', 'motorista')),
  ddd TEXT,
  phone TEXT,
  company TEXT,
  cnpj TEXT,
  logo_url TEXT,
  segment TEXT,
  responsible_name TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  zip_code TEXT,
  cnh TEXT,
  cnh_category TEXT,
  cnh_expiry TEXT,
  antt TEXT,
  vehicle_type TEXT,
  vehicle_brand TEXT,
  vehicle_model TEXT,
  vehicle_year TEXT,
  vehicle_plate TEXT,
  profile_photo_url TEXT,
  vehicle_photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cargas (equivalente a loads)
CREATE TABLE IF NOT EXISTS cargos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shipper_name TEXT,
  title TEXT NOT NULL,
  description TEXT,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  weight NUMERIC NOT NULL,
  value NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'delivered')),
  proposal_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Propostas (transportadora → embarcador)
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cargo_id UUID NOT NULL REFERENCES cargos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value NUMERIC NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Atribuições (transportadora → motorista)
CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cargo_id UUID NOT NULL REFERENCES cargos(id) ON DELETE CASCADE,
  proposal_id UUID NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  transportadora_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  motorista_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value NUMERIC,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Mensagens (dual-channel: proposta OU atribuição)
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID REFERENCES proposals(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES assignments(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT check_channel CHECK (
    (proposal_id IS NOT NULL AND assignment_id IS NULL) OR
    (proposal_id IS NULL AND assignment_id IS NOT NULL)
  )
);

-- Desabilitar RLS (ou configure políticas conforme necessário)
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE cargos DISABLE ROW LEVEL SECURITY;
ALTER TABLE proposals DISABLE ROW LEVEL SECURITY;
ALTER TABLE assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE messages DISABLE ROW LEVEL SECURITY;
