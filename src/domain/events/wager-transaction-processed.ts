import { IntegrationEvent, IntegrationEventProps } from './integration-event.js';
import type { MoneyProps } from '@shared/domain/value-objects/money';

export interface WagerTransactionProcessedData {
  transactionId: string;
  providerId: string;
  externalTransactionId: string;
  walletId: string;
  playerId: string;
  kind: string;
  money: MoneyProps;
}

export class WagerTransactionProcessed extends IntegrationEvent<WagerTransactionProcessedData> {
  readonly eventType = 'WagerTransactionProcessed';
  readonly version = 1;
  static from(p: IntegrationEventProps<WagerTransactionProcessedData>) {
    return new WagerTransactionProcessed(p);
  }
}