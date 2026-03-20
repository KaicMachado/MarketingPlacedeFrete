# Marketplace de Fretes

## Visão Geral

Plataforma completa de marketplace de fretes com autenticação JWT, três tipos de usuários, publicação de cargas, propostas e dashboard.

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24
- **API**: Express 5 com JWT + bcryptjs
- **Frontend**: React + Vite + TailwindCSS + React Query
- **Banco de dados**: PostgreSQL + Drizzle ORM
- **Validação**: Zod (gerado via OpenAPI/Orval)
- **Auth**: JWT (jsonwebtoken)

## Estrutura

```text
artifacts/
├── api-server/         # API REST Express (porta via $PORT)
│   └── src/
│       ├── routes/     # auth, cargos, proposals, dashboard
│       ├── middlewares/ # requireAuth, requireRole
│       └── lib/        # jwt.ts, logger.ts
└── freight-market/     # Frontend React + Vite (porta 22220)
    └── src/
        ├── pages/      # login, register, dashboard, cargos, etc.
        ├── contexts/   # auth-context
        └── components/ # layout, ui

lib/
├── api-spec/           # OpenAPI spec + codegen (Orval)
├── api-client-react/   # Hooks React Query gerados
├── api-zod/            # Schemas Zod gerados
└── db/                 # Schema Drizzle + conexão PostgreSQL
    └── src/schema/
        ├── users.ts
        ├── cargos.ts
        └── proposals.ts
```

## Tipos de Usuário

| Papel | Descrição | Permissões |
|-------|-----------|------------|
| `embarcador` | Quem envia cargas | Publicar cargas, ver propostas, aceitar propostas |
| `transportadora` | Empresa de transporte | Ver cargas, enviar propostas |
| `motorista` | Motorista autônomo | Ver cargas, enviar propostas |

## Endpoints da API

### Auth
- `POST /api/auth/register` — Cadastro
- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Usuário atual (requer token)

### Cargas
- `GET /api/cargos` — Listar cargas (filtro: ?status=open|assigned|delivered)
- `POST /api/cargos` — Criar carga (embarcador only)
- `GET /api/cargos/my` — Minhas cargas (requer auth)
- `GET /api/cargos/:id` — Detalhes + propostas

### Propostas
- `POST /api/proposals` — Enviar proposta (transportadora/motorista)
- `GET /api/proposals` — Minhas propostas (requer auth)
- `POST /api/proposals/:id/accept` — Aceitar proposta (embarcador)

### Dashboard
- `GET /api/dashboard/stats` — Estatísticas do usuário atual

## Como Rodar

O projeto já roda automaticamente no Replit. Para rodar manualmente:

```bash
# Instalar dependências
pnpm install

# Banco de dados (primeira vez)
pnpm --filter @workspace/db run push

# API server
pnpm --filter @workspace/api-server run dev

# Frontend (em outro terminal)
pnpm --filter @workspace/freight-market run dev

# Regenerar código da API (após mudar openapi.yaml)
pnpm --filter @workspace/api-spec run codegen
```

## Variáveis de Ambiente

- `DATABASE_URL` — URL de conexão PostgreSQL (provida pelo Replit)
- `PORT` — Porta do servidor API (provida pelo Replit)
- `JWT_SECRET` — Segredo JWT (padrão: "freight-marketplace-secret-key-2024")

## Segurança

- Senhas hasheadas com bcryptjs (salt 10)
- JWT com expiração de 7 dias
- Autorização por papel em todos os endpoints protegidos
- Validação de inputs com Zod em todas as rotas
