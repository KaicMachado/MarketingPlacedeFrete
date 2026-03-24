# Marketplace de Fretes

## Visão Geral

Plataforma completa de marketplace de fretes com autenticação JWT, três tipos de usuários, publicação de cargas, propostas, atribuições e chat em tempo real.

## Calculadora de Frete (FreightCalculatorModule)

- **Backend**: `POST /api/freight-calculator/calculate` + `GET /api/freight-calculator/antt-table`
- **Tabela ANTT**: `antt-table.ts` — Resolução 6.442/2021, 6 faixas de km × 6 tipos de veículo (tipoI–VI)
- **5 modelos**: Por KM, Por Peso, Por Cubagem, Mínimo ANTT, Frete Final (maior de todos = conformidade legal)
- **Custos**: Pedágio, Seguro de Carga, GRIS, Ad Valorem, Despesas Administrativas
- **Impostos**: ICMS (por alíquota, calculado por dentro), ISS, PIS/COFINS — toggle individual
- **Peso cubado**: fator 300 kg/m³; efetivo = max(peso físico, peso cubado)
- **Aproveitamento**: loadFactor = efectiveWeight / capacidade do veículo
- **Preço sugerido**: totalGross × (1 + margem%)
- **Frontend**: `/calculadora-frete` — layout 3/2 colunas, seções colapsáveis, resultado ao vivo lado direito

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
- **WebSocket**: `@nestjs/websockets` + `@nestjs/platform-socket.io` + `socket.io` (ChatGateway)
- **Frontend**: React + Vite + TailwindCSS + React Query + `socket.io-client`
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
        ├── users.ts                  # 25+ colunas (dados pessoais, empresa, CNH, veículo, fotos)
        ├── cargos.ts                 # Carga com shipperId, vehicleType, isUrgent
        ├── proposals.ts              # Proposta com userId (coluna: user_id)
        ├── messages.ts               # Chat (proposalId | assignmentId | interestId)
        ├── assignments.ts            # Atribuições transportadora→motorista
        ├── freight-announcements.ts  # Anúncios de frete (portal motorista)
        ├── announcement-interests.ts # Interesses de motoristas em anúncios
        ├── ratings.ts                # Avaliações (score 1-5)
        ├── transactions.ts           # Histórico financeiro
        ├── favorites.ts              # Cargas favoritas por usuário
        └── stored-notifications.ts   # Notificações armazenadas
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
- `GET /api/cargos/recommended` — Recomendações personalizadas (filtra por city/state do usuário; fallback: urgentes + recentes)
- `PATCH /api/cargos/:id/deliver` — Marcar carga como entregue (embarcador only)
- `GET /api/cargos/:id` — Detalhes + propostas

### Avaliações
- `POST /api/ratings` — Criar avaliação (cargoId, toUserId, score 1-5, comment?)
- `GET /api/ratings/user/:userId` — Avaliações recebidas por usuário
- `GET /api/ratings/user/:userId/stats` — Média e contagem de avaliações
- `GET /api/ratings/cargo/:cargoId` — Avaliações de um frete
- `GET /api/ratings/cargo/:cargoId/has-rated` — Verifica se usuário já avaliou

### Notificações
- `GET /api/notifications/counts` — Contagem de pendências + unread de notificações armazenadas
- `GET /api/notifications` — Listar notificações armazenadas (últimas 50)
- `POST /api/notifications` — Criar notificação
- `PATCH /api/notifications/:id/read` — Marcar como lida
- `PATCH /api/notifications/read-all` — Marcar todas como lidas
- `DELETE /api/notifications/:id` — Remover notificação

### Favoritos
- `GET /api/favorites` — Listar cargas favoritas (com dados completos da carga)
- `GET /api/favorites/ids` — IDs das cargas favoritas do usuário
- `POST /api/favorites/:cargoId/toggle` — Adicionar/remover dos favoritos
- `POST /api/favorites/:cargoId` — Adicionar favorito
- `DELETE /api/favorites/:cargoId` — Remover favorito
- `GET /api/favorites/:cargoId/check` — Verificar se é favorito

### Transações
- `GET /api/transactions` — Listar transações do usuário (enviadas e recebidas)
- `GET /api/transactions/stats` — Estatísticas (totalPaid, totalReceived, pending, total)
- `POST /api/transactions` — Criar transação (amount, receiverId, cargoId?, description?)
- `GET /api/transactions/:id` — Detalhes de uma transação
- `PATCH /api/transactions/:id/status` — Atualizar status (pending/paid/failed/refunded)

### Pagamentos & Comissão
- **Taxa da plataforma:** 7% sobre o valor de cada frete
- **Fluxo automático:** ao aceitar proposta → `freight_payment` pendente criado automaticamente com chave PIX gerada
- **Tipos de transação:** `freight_payment` (cobrança principal) | `commission` (parte da plataforma) | `payout` (repasse líquido para transportadora)
- `POST /api/transactions/:id/confirm-pix` — Embarcador confirma pagamento PIX → plataforma retém 7%, cria `commission` + `payout` automáticos
- `GET /api/transactions/stats` — Estatísticas do usuário (totalPaid, totalReceived, totalCommission, pendingAmount, pending, total)
- `GET /api/transactions/platform-stats` — Totais globais da plataforma (totalCommission, totalVolume, totalPayouts)
- `POST /api/transactions` — Criar transação manual
- `GET /api/transactions` — Histórico filtrado por tipo (freight_payment + payout do usuário)
- `GET /api/transactions/:id` — Detalhes de uma transação

### WebSocket — Chat em Tempo Real
- **Path**: `/api/socket.io` (roteado pelo proxy do Replit para o API server)
- **Auth**: JWT enviado em `socket.auth.token` na conexão
- **Rooms**: uma room por canal (`proposalId` | `assignmentId` | `interestId`)

| Evento (cliente → servidor) | Payload | Descrição |
|---|---|---|
| `join_room` | `{ roomId, proposalId?, assignmentId?, interestId? }` | Entrar no canal e receber histórico via `init_messages` |
| `send_message` | `{ roomId, content, proposalId?, assignmentId?, interestId? }` | Enviar mensagem (salva no DB, broadcast via `new_message`) |
| `typing` | `{ roomId }` | Emitir indicador de digitação (broadcast via `user_typing`) |
| `leave_room` | `{ roomId }` | Sair da room |

| Evento (servidor → cliente) | Payload | Descrição |
|---|---|---|
| `init_messages` | `{ messages: [], roomId }` | Histórico ao entrar na room |
| `new_message` | `Message` | Nova mensagem para toda a room |
| `user_typing` | `{ userName }` | Outro usuário está digitando |
| `error` | `{ message }` | Erro de autenticação ou permissão |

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
