import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { FailureCode } from '@shared/domain/types/failure-code';
import { ReferenceRules } from '../reference-rules.js';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });
const mk = (kind: WagerTransactionKind, over: Partial<WagerTransactionLike> = {}): WagerTransactionLike => ({
  id: 't1', providerId: 'p', externalTransactionId: 'e1',
  idempotencyKey: 'p:e1', payloadHash: 'h', walletId: 'w1', playerId: 'pl',
  roundId: 'r', gameId: 'g', money: brl('10.00'), kind,
  status: WagerTransactionStatus.Processed, ...over,
});

describe('ReferenceRules', () => {
  test('mesma wallet/round OK', () => {
    const bet = mk(WagerTransactionKind.Bet);
    const ref = mk(WagerTransactionKind.Refund);
    expect(ReferenceRules.validate(ref, bet).ok).toBe(true);
  });
  test('round diferente → REFERENCE_MISMATCH', () => {
    const bet = mk(WagerTransactionKind.Bet, { roundId: 'r1' });
    const ref = mk(WagerTransactionKind.Refund, { roundId: 'r2' });
    const r = ReferenceRules.validate(ref, bet);
    expect(r.ok).toBe(false);
    expect(r.failureCode).toBe(FailureCode.REFERENCE_MISMATCH);
  });
  test('provider diferente → REFERENCE_MISMATCH', () => {
    const bet = mk(WagerTransactionKind.Bet, { providerId: 'p1' });
    const ref = mk(WagerTransactionKind.Refund, { providerId: 'p2' });
    expect(ReferenceRules.validate(ref, bet).failureCode).toBe(FailureCode.REFERENCE_MISMATCH);
  });
  test('moeda diferente → CURRENCY_MISMATCH', () => {
    const bet = mk(WagerTransactionKind.Bet, { money: brl('10.00') });
    const ref = mk(WagerTransactionKind.Refund, {
      money: Money.from({ amount: '10.00', currency: 'USD' }),
    });
    expect(ReferenceRules.validate(ref, bet).failureCode).toBe(FailureCode.CURRENCY_MISMATCH);
  });
});