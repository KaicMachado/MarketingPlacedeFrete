# Marketplace de Fretes

## Visão Geral

Plataforma completa de marketplace de fretes com autenticação JWT, três tipos de usuários, publicação de cargas, propostas, atribuições e chat em tempo real.

## Regras de Comunicação (Critical)

- **Embarcador ↔ Transportadora**: Negociação via propostas + chat de proposta. Embarcador publica cargas, transportadora envia proposta, embarcador aceita.
- **Transportadora ↔ Motorista (direto)**: Após proposta aceita, transportadora atribui motorista via sistema de atribuições. Chat de atribuição é exclusivo entre eles.
- **Transportadora ↔ Motorista (portal)**: Transportadora anuncia frete no portal público; motorista demonstra interesse; canal de chat via `interestId` é criado.
- **Motorista não envia propostas** (recebe atribuições ou demonstra interesse em anúncios). Backend retorna 403 se motorista tentar criar proposta.
- **Canal triplo de mensagens**: `messages` table tem `proposalId` (embarcador↔transportadora), `assignmentId` (transportadora↔motorista direto) ou `interestId` (transportadora↔motorista via anúncio).

## Fluxo Completo

**Fluxo 1 — Atribuição Direta:**
1. Embarcador cria carga
2. Transportadora envia proposta + negocia via chat de proposta
3. Embarcador aceita proposta → carga vira "assigned"
4. Transportadora atribui motorista (via POST /api/assignments)
5. Motorista aceita/rejeita atribuição + chat com transportadora via chat de atribuição

**Fluxo 2 — Portal de Anúncios (estilo FreteRas):**
1. Transportadora (com proposta aceita) anuncia o frete no portal (POST /api/freight-announcements)
2. Motoristas veem o anúncio no "Quadro de Fretes" (/freight-board)
3. Motorista clica "Tenho Interesse" → cria registro em `announcement_interests` + canal de chat
4. Transportadora vê interessados em "Meus Anúncios" e conversa com cada motorista

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24
- **API**: NestJS 11 com tsx (sem emitDecoratorMetadata — usa @Inject() explícito)
- **Frontend**: React + Vite + TailwindCSS + React Query
- **Banco de dados**: PostgreSQL + Drizzle ORM
- **Validação**: Zod (gerado via OpenAPI/Orval)
- **Auth**: JWT via @nestjs/jwt + bcryptjs + passport-jwt

## Estrutura

```text
artifacts/
├── api-server/         # API REST NestJS (porta via $PORT, padrão 3000)
│   └── src/
│       ├── main.ts            # Bootstrap NestJS
│       ├── app.module.ts      # Módulo raiz
│       ├── auth/              # AuthModule: register, login, JWT guard/strategy
│       ├── cargos/            # CargosModule: CRUD de cargas
│       ├── proposals/         # ProposalsModule: propostas
│       ├── messages/          # MessagesModule: chat por proposta (polling 4s)
│       ├── upload/            # UploadModule: upload de imagens (público, sem JWT)
│       └── dashboard/         # DashboardModule: estatísticas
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
        ├── users.ts       # 25+ colunas (dados pessoais, empresa, CNH, veículo, fotos)
        ├── cargos.ts      # Carga com shipperId (coluna: shipper_id)
        ├── proposals.ts   # Proposta com userId (coluna: user_id)
        └── messages.ts    # Chat por proposta
```

## Detalhes Técnicos - NestJS sem emitDecoratorMetadata

O api-server usa NestJS com `tsx` (esbuild), que não suporta `emitDecoratorMetadata`.
Para contornar isso, todos os construtores usam `@Inject(ServiceClass)` explícito:

```typescript
// Correto — não depende de reflective metadata:
constructor(@Inject(JwtService) private jwtService: JwtService) {}

// Errado — dependeria de emitDecoratorMetadata:
constructor(private jwtService: JwtService) {}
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
- `POST /api/cargos` — Criar carga (embarcador only) — campos: title, origin, destination, weight, value, vehicleType?, isUrgent?, description?, imageUrl?
- `GET /api/cargos/my` — Minhas cargas (requer auth)
- `PATCH /api/cargos/:id/deliver` — Marcar carga como entregue (embarcador only)
- `GET /api/cargos/:id` — Detalhes + propostas

### Avaliações
- `POST /api/ratings` — Criar avaliação (cargoId, toUserId, score 1-5, comment?)
- `GET /api/ratings/user/:userId` — Avaliações recebidas por usuário
- `GET /api/ratings/user/:userId/stats` — Média e contagem de avaliações
- `GET /api/ratings/cargo/:cargoId` — Avaliações de um frete
- `GET /api/ratings/cargo/:cargoId/has-rated` — Verifica se usuário já avaliou

### Notificações
- `GET /api/notifications/counts` — Contagem de pendências (pendingProposals, pendingAssignments, pendingInterests)

### Propostas
- `POST /api/proposals` — Enviar proposta (transportadora/motorista)
- `GET /api/proposals` — Minhas propostas (requer auth)
- `POST /api/proposals/:id/accept` — Aceitar proposta (embarcador)

### Dashboard
- `GET /api/dashboard/stats` — Estatísticas do usuário atual

### Upload
- `POST /api/upload/image` — Upload de imagem de carga (multipart/form-data, requer auth)
- `GET /api/uploads/:filename` — Serve arquivos estáticos (pasta `uploads/`)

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
- Autorização por papel em todos os endpoints protegidos (RolesGuard)
- Validação de inputs em todas as rotas
