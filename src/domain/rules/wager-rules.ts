import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { LedgerDirection } from '@domain/ledger/ledger-direction';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

export interface BalanceEffect {
  affectsBalance: boolean;
  direction?: LedgerDirection;
}


export class WagerRules {
  static balanceEffect(tx: WagerTransactionLike, reference?: WagerTransactionLike): BalanceEffect {
    switch (tx.kind) {
      case WagerTransactionKind.Bet:
        return { affectsBalance: true, direction: LedgerDirection.Debit };
      case WagerTransactionKind.Win:
      case WagerTransactionKind.Refund:
      case WagerTransactionKind.Opening:
        return { affectsBalance: true, direction: LedgerDirection.Credit };
      case WagerTransactionKind.Loss:
        return { affectsBalance: false };
      case WagerTransactionKind.Rollback:
        if (!reference) throw new Error('ROLLBACK requires reference');
        return {
          affectsBalance: true,
          direction:
            reference.kind === WagerTransactionKind.Bet
              ? LedgerDirection.Credit
              : LedgerDirection.Debit,
        };
    }
  }

  static requiresReference(kind: WagerTransactionKind): boolean {
    return kind === WagerTransactionKind.Refund || kind === WagerTransactionKind.Rollback;
  }

 
  static isInternalKind(kind: WagerTransactionKind): boolean {
    return kind === WagerTransactionKind.Opening;
  }
}