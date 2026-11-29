import { Money } from '@shared/domain/value-objects/money';

export const toMoney = (amount: string, currency: string): Money =>
  Money.from({ amount, currency });

export const fromMoney = (m: Money): { amount: string; currency: string } => ({
  amount: m.toJSON().amount,
  currency: m.currency,
});