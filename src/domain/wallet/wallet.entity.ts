import { Money } from '@shared/domain/value-objects/money';
import { InsufficientFundsError } from '@shared/domain/errors/insufficient-funds.error';
import { CurrencyMismatchError } from '@shared/domain/errors/currency-mismatch.error';

export interface WalletState {
  id: string;
  playerId: string;
  currency: string;
  balance: Money;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BalanceChange {
  balanceBefore: Money;
  balanceAfter: Money;
}

export class Wallet {
  private constructor(
    public readonly id: string,
    public readonly playerId: string,
    public readonly currency: string,
    private _balance: Money,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  static open(props: { id: string; playerId: string; initialBalance: Money }): Wallet {
    const now = new Date();
    return new Wallet(
      props.id, props.playerId, props.initialBalance.currency,
      props.initialBalance, 1, now, now,
    );
  }

  static rehydrate(state: WalletState): Wallet {
    return new Wallet(
      state.id, state.playerId, state.currency,
      state.balance, state.version, state.createdAt, state.updatedAt,
    );
  }

  get balance(): Money { return this._balance; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  debit(amount: Money): BalanceChange {
    this.assertSameCurrency(amount);
    if (this._balance.isLessThan(amount)) throw new InsufficientFundsError();
    const before = this._balance;
    this._balance = this._balance.subtract(amount);
    this._version += 1;
    this._updatedAt = new Date();
    return { balanceBefore: before, balanceAfter: this._balance };
  }

  credit(amount: Money): BalanceChange {
    this.assertSameCurrency(amount);
    const before = this._balance;
    this._balance = this._balance.add(amount);
    this._version += 1;
    this._updatedAt = new Date();
    return { balanceBefore: before, balanceAfter: this._balance };
  }

  private assertSameCurrency(money: Money): void {
    if (money.currency !== this.currency) {
      throw new CurrencyMismatchError(this.currency, money.currency);
    }
  }
}