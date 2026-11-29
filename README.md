# Distributed Wagering Processor

Sistema financeiro distribuído para processar apostas de múltiplos provedores.

## Stack (obrigatória)
- **Runtime / package manager / test runner:** Bun 1.x
- **Linguagem:** TypeScript em modo estrito
- **Framework:** NestJS
- **Banco:** PostgreSQL
- **Mensageria:** AWS SQS via LocalStack ou MiniStack
- **Orquestração local:** Docker Compose
- **Migrations:** versionadas e reversíveis

## Setup

```bash
cp .env.example .env
docker compose up -d
bun install
bunx mikro-orm migration:up
bun run dev
```

### Testes

```bash
bun test
bun test test/integration
bun test test/concurrency
```

## Comandos

```bash
bun install
bun run dev
bun test
bunx mikro-orm migration:up
bunx mikro-orm migration:down
```

## Decisões resumidas

- **Concorrência:** lock pessimista por `walletId` (`SELECT ... FOR UPDATE`), com `version` na wallet e constraints únicas no ledger/transações.
- **Dinheiro:** `Money` imutável com `decimal.js`, string decimal com 2 casas, persistido como `numeric(20,2)` + `currency varchar(3)`.
- **Idempotência:** `Idempotency-Key` + `payloadHash` SHA-256 de JSON canônico; replay no mesmo payload, `409` em conflito; `UNIQUE(idempotency_key)`.
- **Outbox/Inbox:** mesma transação SQL para estado + outbox/inbox; publicação com `FOR UPDATE SKIP LOCKED`; ack somente após commit.
- **Autenticação:** `AuthGuard` no-op documentado; extensão por `ProviderIdentityPort`.

Detalhes completos em [ARCHITECTURE.md](./ARCHITECTURE.md).
