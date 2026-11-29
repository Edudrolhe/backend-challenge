import Decimal from 'decimal.js';
import { InvalidMoneyError } from '../errors/invalid-money.error.js';

export interface MoneyProps {
  amount: string;
  currency: string;
}

export class Money {
  private constructor(
    private readonly value: Decimal,
    public readonly currency: string,
  ) {}

  static from(props: MoneyProps): Money {
    if (!props || typeof props.amount !== 'string' || typeof props.currency !== 'string') {
      throw new InvalidMoneyError('amount and currency must be strings');
    }
    const raw = props.amount.trim();
    if (raw === '') throw new InvalidMoneyError('empty amount');
    if (/e/i.test(raw)) throw new InvalidMoneyError('scientific notation not allowed');
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      throw new InvalidMoneyError(`invalid amount format: ${raw}`);
    }
    if (!/^[A-Z]{3}$/.test(props.currency)) {
      throw new InvalidMoneyError(`invalid currency: ${props.currency}`);
    }
    const dec = new Decimal(raw);
    if (!dec.isFinite()) throw new InvalidMoneyError('non-finite');
    if (dec.isNegative()) throw new InvalidMoneyError('negative amount not allowed');
    return new Money(dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP), props.currency);
  }

  static zero(currency: string): Money {
    return Money.from({ amount: '0.00', currency });
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.plus(other.value), this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.minus(other.value), this.currency);
  }

  negate(): Money {
    return new Money(this.value.negated(), this.currency);
  }

  isZero(): boolean { return this.value.isZero(); }
  isPositive(): boolean { return this.value.isPositive(); }
  isNegative(): boolean { return this.value.isNegative(); }
  isLessThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.lessThan(other.value);
  }
  equals(other: Money): boolean {
    return this.currency === other.currency && this.value.equals(other.value);
  }

  toJSON(): MoneyProps {
    return { amount: this.value.toFixed(2), currency: this.currency };
  }
  toString(): string { return `${this.toJSON().amount} ${this.currency}`; }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new InvalidMoneyError(`currency mismatch: ${this.currency} vs ${other.currency}`);
    }
  }
}