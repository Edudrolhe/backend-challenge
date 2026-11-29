import { describe, expect, test } from 'bun:test';
import { Money } from '../money.js';

describe('Money', () => {
  test('accepts valid decimal string', () => {
    expect(Money.from({ amount: '25.00', currency: 'BRL' }).toString()).toBe('25.00 BRL');
  });
  test('rejects scientific notation', () => {
    expect(() => Money.from({ amount: '1e3', currency: 'BRL' })).toThrow();
  });
  test('rejects >2 decimal places', () => {
    expect(() => Money.from({ amount: '10.123', currency: 'BRL' })).toThrow();
  });
  test('rejects empty', () => {
    expect(() => Money.from({ amount: '', currency: 'BRL' })).toThrow();
  });
  test('adds same currency', () => {
    const a = Money.from({ amount: '10.50', currency: 'BRL' });
    const b = Money.from({ amount: '0.50', currency: 'BRL' });
    expect(a.add(b).toString()).toBe('11.00 BRL');
  });
  test('rejects currency mismatch', () => {
    const a = Money.from({ amount: '1.00', currency: 'BRL' });
    const b = Money.from({ amount: '1.00', currency: 'USD' });
    expect(() => a.add(b)).toThrow();
  });
});
