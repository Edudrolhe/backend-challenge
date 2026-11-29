import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { WagerTransaction } from '../wager-transaction.entity.js';
import { WagerTransactionKind } from '../wager-transaction.kind.js';
import { WagerTransactionStatus } from '../wager-transaction.status.js';
import { LedgerDirection } from '@domain/ledger/ledger-direction';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });
const base = {
  id: 't1', providerId: 'p', externalTransactionId: 'e1',
  idempotencyKey: 'p:e1', payloadHash: 'h', walletId: 'w1', playerId: 'pl',
  roundId: 'r', gameId: 'g', money: brl('10.00'), createdAt: new Date(),
};

describe('WagerTransaction', () => {
  test('OPENING is internal → throws', () => {
    expect(() => WagerTransaction.create({ ...base, kind: WagerTransactionKind.Opening })).toThrow();
  });
  test('REFUND without ref → throws', () => {
    expect(() => WagerTransaction.create({ ...base, kind: WagerTransactionKind.Refund })).toThrow();
  });
  test('BET without ref OK, status PENDING', () => {
    const t = WagerTransaction.create({ ...base, kind: WagerTransactionKind.Bet });
    expect(t.status).toBe(WagerTransactionStatus.Pending);
  });
  test('transition from PROCESSED throws', () => {
    const t = WagerTransaction.create({ ...base, kind: WagerTransactionKind.Bet });
    t.markProcessed(undefined, new Date());
    expect(() => t.reject('X' as any)).toThrow();
  });
  test('ledgerDirectionFor BET = DEBIT', () => {
    const t = WagerTransaction.create({ ...base, kind: WagerTransactionKind.Bet });
    expect(t.ledgerDirectionFor()).toBe(LedgerDirection.Debit);
  });
});