import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { FailureCode } from '@shared/domain/types/failure-code';
import { ReversalRules } from '../reversal-rules.js';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });
const mk = (kind: WagerTransactionKind, over: Partial<WagerTransactionLike> = {}): WagerTransactionLike => ({
  id: 't1', providerId: 'p', externalTransactionId: 'e1',
  idempotencyKey: 'p:e1', payloadHash: 'h', walletId: 'w1', playerId: 'pl',
  roundId: 'r', gameId: 'g', money: brl('10.00'), kind,
  status: WagerTransactionStatus.Processed, ...over,
});

describe('ReversalRules', () => {
  test('REFUND de BET permitido', () => {
    const bet = mk(WagerTransactionKind.Bet);
    const refund = mk(WagerTransactionKind.Refund);
    expect(ReversalRules.validate(refund, bet).ok).toBe(true);
  });
  test('REFUND de WIN rejeitado', () => {
    const win = mk(WagerTransactionKind.Win);
    const refund = mk(WagerTransactionKind.Refund);
    expect(ReversalRules.validate(refund, win).failureCode).toBe(FailureCode.REFERENCE_MISMATCH);
  });
  test('ROLLBACK de REFUND permitido', () => {
    const refund = mk(WagerTransactionKind.Refund);
    const rb = mk(WagerTransactionKind.Rollback);
    expect(ReversalRules.validate(rb, refund).ok).toBe(true);
  });
  test('valor divergente rejeitado', () => {
    const bet = mk(WagerTransactionKind.Bet, { money: brl('10.00') });
    const refund = mk(WagerTransactionKind.Refund, { money: brl('5.00') });
    expect(ReversalRules.validate(refund, bet).ok).toBe(false);
  });
  test('alreadyReversedBy detecta reversão prévia PROCESSED', () => {
    const prior: WagerTransactionLike[] = [
      mk(WagerTransactionKind.Refund, { status: WagerTransactionStatus.Processed }),
    ];
    expect(ReversalRules.alreadyReversedBy(WagerTransactionKind.Refund, prior)).toBe(true);
  });
});