import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { LedgerDirection } from '@domain/ledger/ledger-direction';
import { WagerRules } from '../wager-rules.js';
import type { WagerTransactionLike } from '@domain/wager-transaction/wager-transaction.types';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });

const mk = (kind: WagerTransactionKind, over: Partial<WagerTransactionLike> = {}): WagerTransactionLike => ({
  id: 't1', providerId: 'p', externalTransactionId: 'e1',
  idempotencyKey: 'p:e1', payloadHash: 'h', walletId: 'w1', playerId: 'pl',
  roundId: 'r', gameId: 'g', money: brl('10.00'), kind,
  status: WagerTransactionStatus.Pending, ...over,
});

describe('WagerRules', () => {
  test('BET → DEBIT', () => {
    const r = WagerRules.balanceEffect(mk(WagerTransactionKind.Bet));
    expect(r.affectsBalance).toBe(true);
    expect(r.direction).toBe(LedgerDirection.Debit);
  });
  test('WIN → CREDIT', () => {
    expect(WagerRules.balanceEffect(mk(WagerTransactionKind.Win)).direction).toBe(LedgerDirection.Credit);
  });
  test('LOSS → sem efeito', () => {
    expect(WagerRules.balanceEffect(mk(WagerTransactionKind.Loss)).affectsBalance).toBe(false);
  });
  test('REFUND → CREDIT', () => {
    expect(WagerRules.balanceEffect(mk(WagerTransactionKind.Refund)).direction).toBe(LedgerDirection.Credit);
  });
  test('ROLLBACK de BET → CREDIT', () => {
    const bet = mk(WagerTransactionKind.Bet);
    const rb = mk(WagerTransactionKind.Rollback);
    expect(WagerRules.balanceEffect(rb, bet).direction).toBe(LedgerDirection.Credit);
  });
  test('ROLLBACK de WIN → DEBIT', () => {
    const win = mk(WagerTransactionKind.Win);
    const rb = mk(WagerTransactionKind.Rollback);
    expect(WagerRules.balanceEffect(rb, win).direction).toBe(LedgerDirection.Debit);
  });
  test('requiresReference: REFUND e ROLLBACK', () => {
    expect(WagerRules.requiresReference(WagerTransactionKind.Refund)).toBe(true);
    expect(WagerRules.requiresReference(WagerTransactionKind.Rollback)).toBe(true);
    expect(WagerRules.requiresReference(WagerTransactionKind.Bet)).toBe(false);
  });
});