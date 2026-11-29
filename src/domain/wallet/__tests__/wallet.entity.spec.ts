import { describe, expect, test } from 'bun:test';
import { Money } from '@shared/domain/value-objects/money';
import { Wallet } from '../wallet.entity.js';
import { InsufficientFundsError } from '@shared/domain/errors/insufficient-funds.error';

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });

describe('Wallet', () => {
  test('open sets version 1', () => {
    const w = Wallet.open({ id: 'w1', playerId: 'p1', initialBalance: brl('100.00') });
    expect(w.version).toBe(1);
  });
  test('debit reduces and increments version', () => {
    const w = Wallet.open({ id: 'w1', playerId: 'p1', initialBalance: brl('100.00') });
    const c = w.debit(brl('30.00'));
    expect(w.balance.toString()).toBe('70.00 BRL');
    expect(w.version).toBe(2);
    expect(c.balanceBefore.toString()).toBe('100.00 BRL');
  });
  test('debit beyond balance throws and does not change', () => {
    const w = Wallet.open({ id: 'w1', playerId: 'p1', initialBalance: brl('10.00') });
    expect(() => w.debit(brl('11.00'))).toThrow(InsufficientFundsError);
    expect(w.balance.toString()).toBe('10.00 BRL');
    expect(w.version).toBe(1);
  });
  test('currency mismatch throws', () => {
    const w = Wallet.open({ id: 'w1', playerId: 'p1', initialBalance: brl('10.00') });
    expect(() => w.credit(Money.from({ amount: '5.00', currency: 'USD' }))).toThrow();
  });
});