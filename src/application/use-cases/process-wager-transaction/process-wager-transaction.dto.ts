import type { MoneyProps } from '@shared/domain/value-objects/money';
import type { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import type { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import type { FailureCode } from '@shared/domain/types/failure-code';

export interface ProcessWagerTransactionInput {
  messageId?: string;              // presente quando vier do SQS
  providerId: string;
  externalTransactionId: string;
  idempotencyKey: string;
  playerId: string;
  walletId: string;
  roundId: string;
  gameId: string;
  kind: WagerTransactionKind;
  money: MoneyProps;
  referenceExternalTransactionId?: string;
  correlationId?: string;
}

export interface ProcessWagerTransactionOutput {
  transactionId: string;
  status: WagerTransactionStatus;
  balance: MoneyProps;
  idempotentReplay: boolean;
  failureCode?: FailureCode;
}