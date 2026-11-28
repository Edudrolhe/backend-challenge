import { FailureCode } from '@shared/domain/types/failure-code';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

export interface ReversalCheck {
  ok: boolean;
  failureCode?: FailureCode;
}


export class ReversalRules {
  static validate(reversal: WagerTransactionLike, reference: WagerTransactionLike): ReversalCheck {
    if (reversal.kind === WagerTransactionKind.Refund) {
      if (reference.kind !== WagerTransactionKind.Bet) {
        return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
      }
    }

    if (reversal.kind === WagerTransactionKind.Rollback) {
      const allowed = new Set([
        WagerTransactionKind.Bet,
        WagerTransactionKind.Win,
        WagerTransactionKind.Refund,
      ]);
      if (!allowed.has(reference.kind)) {
        return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
      }
    }

    if (!reversal.money.equals(reference.money)) {
      return { ok: false, failureCode: FailureCode.REFERENCE_MISMATCH };
    }

    return { ok: true };
  }

  
  static alreadyReversedBy(
    reversalKind: WagerTransactionKind,
    priorReversals: WagerTransactionLike[],
  ): boolean {
    return priorReversals.some(
      (r) => r.kind === reversalKind && r.status === 'PROCESSED',
    );
  }
}