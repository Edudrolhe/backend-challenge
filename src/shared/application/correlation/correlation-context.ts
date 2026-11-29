import { AsyncLocalStorage } from 'async_hooks';

export interface CorrelationData {
  correlationId: string;
  messageId?: string;
  transactionId?: string;
  walletId?: string;
  providerId?: string;
}

export class CorrelationContext {
  private static storage = new AsyncLocalStorage<CorrelationData>();

  static run<T>(data: CorrelationData, fn: () => T): T {
    return this.storage.run(data, fn);
  }

  static get(): CorrelationData | undefined {
    return this.storage.getStore();
  }

  static set(partial: Partial<CorrelationData>): void {
    const cur = this.storage.getStore();
    if (cur) Object.assign(cur, partial);
  }
}