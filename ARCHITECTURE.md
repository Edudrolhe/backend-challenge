# Decisões de Arquitetura

## 1. Concorrência
Unidade = `walletId`. Estratégia escolhida: **pessimistic lock** (`SELECT ... FOR UPDATE`)
no `WalletRepository.findByIdForUpdate`. Combinado com `version` na wallet (optimistic
fallback) e `UNIQUE(transaction_id, wallet_id)` no ledger. Não há lock global.

## 2. ORM e estratégia transacional
**Escolha: MikroORM (preferencial).** Justificativa:
- **Unit of Work / Identity Map explícitos:** o `EntityManager` do MikroORM controla ciclo de vida, identity map e flush transacional, reduzindo inconsistências de estado em memória.
- **Transações explícitas:** `EntityManager.transactional()`/contexto transacional permite delimitar claramente o boundary de consistência por caso de uso.
- **Locking nativo:** suporte a `LockMode.PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`) para concorrência por `walletId`.
- **Mapeamento e controle fino:** permite mapear `numeric(20,2)`/`varchar` e usar SQL parametrizado/controlado onde necessário (outbox `FOR UPDATE SKIP LOCKED`).

**Estratégia transacional adotada:**
- `MikroOrmUnitOfWork` encapsula a execução em transação: cada `run()` cria uma fork limpa e executa `fork.transactional(...)`, garantindo isolamento de identity map por requisição/operação.
- Repositórios recebem o `EntityManager` transacional e persistem wallet, ledger, transação, inbox e outbox na **mesma transação SQL** (atomicidade).
- Leituras críticas de concorrência usam `findByIdForUpdate` com `LockMode.PESSIMISTIC_WRITE`.
- Publicação do outbox ocorre após commit, em worker/publisher separado, com `FOR UPDATE SKIP LOCKED`.

## 3. Dinheiro
`Money` imutável baseado em `decimal.js`, entrada e serialização como **string decimal**
com 2 casas. Nunca `number`/`float`.

**Mapeamento string ↔ ORM:**
- **Domínio/API:** `amount` como string decimal (`"10.00"`), `currency` como string ISO (`"BRL"`).
- **ORM/Postgres:** `amount`/`balance`/`balance_before`/`balance_after` como `numeric(20,2)`, `currency` como `varchar(3)`.
- **Conversão:** ORM lê/escreve valores numéricos do banco como string/decimal controlado; domínio converte via `Money.from({ amount, currency })` e expõe `toJSON()`/string formatada com 2 casas.

## 4. Idempotência
- Header `Idempotency-Key` = fonte da verdade (default `providerId:externalTransactionId`).
- `payloadHash` = SHA-256 de JSON canônico (chaves ordenadas) do subconjunto de negócio.
- Mesma key + payload idêntico → replay; payload divergente → `409 PAYLOAD_CONFLICT`.
- **Persistente**: `UNIQUE(idempotency_key)` no banco.

**Algoritmo do payloadHash (JSON canônico):**
1. Seleciona subconjunto de negócio (campos que definem semanticamente a operação, ex.: provider, externalTransactionId, wallet/player, kind, amount, currency, referência).
2. Serializa em JSON canônico com chaves ordenadas recursivamente (mesma estrutura lógica => mesma string).
3. Calcula `SHA-256` da string canônica e persiste o hash hex.
4. No recebimento, recalcula o hash; mesma `idempotency_key` + hash igual = replay idempotente, hash diferente = conflito (`PAYLOAD_CONFLICT`).

## 5. Referências fora de ordem
`REFUND`/`ROLLBACK` sem referência viram `PENDING_REFERENCE`. Worker agendado
reprocessa com backoff. TTL padrão: **24h**; máx. tentativas: **10**. Expirado → `REJECTED`
com `PENDING_REFERENCE_EXPIRED`.

## 6. Mensageria
- Consumer SQS usa **inbox persistente** `(consumer_name, message_id)`.
- `ack` **somente após commit**.
- Erros de negócio → ack (terminal). Transitórios → `nack` com backoff exponencial.
- Excedeu tentativas → DLQ.

## 7. Transactional Outbox
Wallet + ledger + transação + inbox + outbox participam da **mesma transação SQL**.
Publisher usa `FOR UPDATE SKIP LOCKED` para múltiplas instâncias sem duplicar.

## 8. Autenticação
**Não implementada** por decisão (seção 2 permite). `AuthGuard` é no-op; ponto de
extensão em `ProviderIdentityPort`. Endpoints de health abertos; fila = canal interno
confiável; identidade do provedor no payload é validada pelo domínio.

## 9. Taxonomia de failureCode
`INSUFFICIENT_FUNDS`, `NEGATIVE_BALANCE_ON_REVERSAL`, `REFERENCE_MISMATCH`,
`REFERENCE_ALREADY_REVERSED`, `REFERENCE_NOT_FOUND`, `CURRENCY_MISMATCH`,
`PAYLOAD_CONFLICT`, `WALLET_NOT_FOUND`, `PENDING_REFERENCE_EXPIRED`, `INVALID_STATE`.

## 10. Mapeamento HTTP
| Situação | HTTP |
|---|---|
| Payload inválido | 400 |
| Conflito de idempotência | 409 |
| Wallet duplicada | 409 |
| Saldo insuficiente / reversão negativa | 422 |
| Referência inválida | 422 |
| Wallet não encontrada | 404 |
| Infraestrutura transitória | 503 |

## 11. Transições de estado da WagerTransaction

- **PENDING** → `PROCESSED` | `PENDING_REFERENCE` | `REJECTED` | `FAILED`
- **PENDING_REFERENCE** → `PROCESSED` | `REJECTED` | `FAILED`
- **PROCESSED / REJECTED / FAILED** → terminais (nenhuma transição permitida; tentativa gera erro de programação `InvalidTransactionStateError`).
- **OPENING** é kind interno: não pode ser submetido pela API nem pela fila; transações criadas pelo sistema usam `rehydrate`/fluxo interno.

## 12. Limitações conhecidas
- Autenticação não implementada (documentada).
- Métricas em memória (não Prometheus).
- Teste de carga não incluído.
