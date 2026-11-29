import { IntegrationEvent, IntegrationEventProps } from './integration-event.js';
import type { MoneyProps } from '@shared/domain/value-objects/money';
import type { LedgerDirection } from '@domain/ledger/ledger-direction';

export interface WalletBalanceChangedData {
  walletId: string;
  transactionId: string;
  direction: LedgerDirection;
  money: MoneyProps;
  balanceBefore: MoneyProps;
  balanceAfter: MoneyProps;
  walletVersion: number;
}

export class WalletBalanceChanged extends IntegrationEvent<WalletBalanceChangedData> {
  readonly eventType = 'WalletBalanceChanged';
  readonly version = 1;
  static from(p: IntegrationEventProps<WalletBalanceChangedData>) {
    return new WalletBalanceChanged(p);
  }
}