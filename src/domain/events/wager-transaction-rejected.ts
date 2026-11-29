import { IntegrationEvent, IntegrationEventProps } from './integration-event.js';
import type { MoneyProps } from '@shared/domain/value-objects/money';
import type { FailureCode } from '@shared/domain/types/failure-code';

export interface WagerTransactionRejectedData {
  transactionId: string;
  providerId: string;
  externalTransactionId: string;
  walletId: string;
  kind: string;
  money: MoneyProps;
  failureCode: FailureCode;
}

export class WagerTransactionRejected extends IntegrationEvent<WagerTransactionRejectedData> {
  readonly eventType = 'WagerTransactionRejected';
  readonly version = 1;
  static from(p: IntegrationEventProps<WagerTransactionRejectedData>) {
    return new WagerTransactionRejected(p);
  }
}