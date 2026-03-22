import { supabase } from './supabase.js';

const SQL = `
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

-- Cargas
CREATE TABLE IF NOT EXISTS cargos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  weight NUMERIC NOT NULL,
  value NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'delivered')),
  proposal_count INTEGER NOT NULL DEFAULT 0,
  shipper_name TEXT,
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
  CHECK (
    (proposal_id IS NOT NULL AND assignment_id IS NULL) OR
    (proposal_id IS NULL AND assignment_id IS NOT NULL)
  )
);
`;

async function migrate() {
  console.log('Conectando ao Supabase...');
  const { error } = await supabase.rpc('exec_sql', { sql: SQL }).single();
  if (error) {
    // Tentar via REST direto se RPC não disponível
    const url = `${process.env.SUPABASE_URL}/rest/v1/rpc/exec_sql`;
    console.log('RPC não disponível, tentando SQL direto...');

    // Usar o endpoint de SQL da Management API
    const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/`, {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
      },
    });
    console.log('Supabase responde:', res.status);
    console.log('Erro original:', error.message);
    console.log('\nExecute o SQL manualmente no Supabase SQL Editor.');
    return;
  }
  console.log('Tabelas criadas com sucesso!');
}

migrate().catch(console.error);
