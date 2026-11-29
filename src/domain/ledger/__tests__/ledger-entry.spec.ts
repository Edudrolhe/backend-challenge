import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { WalletLedgerEntry } from '../wallet-ledger-entry.entity.js';
import { LedgerDirection } from '../ledger-direction.js';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });
const base = { id: 'l1', walletId: 'w1', transactionId: 't1', createdAt: new Date() };

describe('WalletLedgerEntry', () => {
  test('balanced debit', () => {
    const e = WalletLedgerEntry.create({ ...base, direction: LedgerDirection.Debit,
      money: brl('10.00'), balanceBefore: brl('100.00'), balanceAfter: brl('90.00') });
    expect(e.isBalanced()).toBe(true);
  });
  test('throws on inconsistent arithmetic', () => {
    expect(() => WalletLedgerEntry.create({ ...base, direction: LedgerDirection.Debit,
      money: brl('10.00'), balanceBefore: brl('100.00'), balanceAfter: brl('95.00') })).toThrow();
  });
});