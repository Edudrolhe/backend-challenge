# Distributed Wagering Processor

Sistema financeiro distribuído para processar apostas de múltiplos provedores.

## Stack
Node.js/npm · TypeScript strict · NestJS · MikroORM · PostgreSQL · AWS SQS (LocalStack) · Docker Compose (Bun opcional)

## Setup

```bash
cp .env.example .env
docker compose up -d
npm install
npx mikro-orm migration:up
npm run dev
```

### Testes

```bash
# com Bun (conforme enunciado)
bun test
bun test test/integration
bun test test/concurrency
```

> Observação: neste ambiente `bun` não está instalado; os testes foram validados com Vitest usando alias `bun:test`.

## Comandos

```bash
bun run dev
bun test
bunx mikro-orm migration:up
bunx mikro-orm migration:down
```

Equivalentes npm:

```bash
npm run dev
npm run build
npm run start
npx mikro-orm migration:up
npx mikro-orm migration:down
```

## Decisões resumidas

- **Concorrência:** lock pessimista por `walletId` (`SELECT ... FOR UPDATE`), com `version` na wallet e constraints únicas no ledger/transações.
- **Dinheiro:** `Money` imutável com `decimal.js`, string decimal com 2 casas, persistido como `numeric(20,2)` + `currency varchar(3)`.
- **Idempotência:** `Idempotency-Key` + `payloadHash` SHA-256 de JSON canônico; replay no mesmo payload, `409` em conflito; `UNIQUE(idempotency_key)`.
- **Outbox/Inbox:** mesma transação SQL para estado + outbox/inbox; publicação com `FOR UPDATE SKIP LOCKED`; ack somente após commit.
- **Autenticação:** `AuthGuard` no-op documentado; extensão por `ProviderIdentityPort`.

Detalhes completos em [ARCHITECTURE.md](./ARCHITECTURE.md).
