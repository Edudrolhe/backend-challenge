import type { Money } from '@shared/domain/value-objects/money';
import type { FailureCode } from '@shared/domain/types/failure-code';
import type { WagerTransactionKind } from './wager-transaction.kind.js';
import type { WagerTransactionStatus } from './wager-transaction.status.js';

/** Contrato mínimo usado pelas regras de negócio — não é a entidade. */
export interface WagerTransactionLike {
  readonly id: string;
  readonly providerId: string;
  readonly externalTransactionId: string;
  readonly idempotencyKey: string;
  readonly payloadHash: string;
  readonly walletId: string;
  readonly playerId: string;
  readonly roundId: string;
  readonly gameId: string;
  readonly kind: WagerTransactionKind;
  readonly money: Money;
  readonly referenceExternalTransactionId?: string;
  readonly status: WagerTransactionStatus;
  readonly failureCode?: FailureCode;
}