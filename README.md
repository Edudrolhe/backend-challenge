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

> Alternativa com Bun: `bun install`, `bunx mikro-orm migration:up`, `bun run dev:bun`.
