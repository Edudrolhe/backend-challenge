import { FailureCode } from '@shared/domain/types/failure-code';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

export interface ReferenceCheck {
  ok: boolean;
  failureCode?: FailureCode;
}


export class ReferenceRules {
  static validate(tx: WagerTransactionLike, ref: WagerTransactionLike): ReferenceCheck {
    if (tx.providerId !== ref.providerId) {
      return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
    }
    if (tx.playerId !== ref.playerId) {
      return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
    }
    if (tx.walletId !== ref.walletId) {
      return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
    }
    if (tx.roundId !== ref.roundId) {
      return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
    }
    if (tx.money.currency !== ref.money.currency) {
      return { ok: false, failureCode: FailureCode.CURRENCY_MISMATCH };
    }
    return { ok: true };
  }
}