import { WagerTransaction } from './wager-transaction.entity.js';

export interface WagerTransactionRepository {
  findById(id: string): Promise<WagerTransaction | null>;
  findByIdempotencyKey(key: string): Promise<WagerTransaction | null>;
  findByExternal(providerId: string, extId: string): Promise<WagerTransaction | null>;
  findPendingReference(limit: number): Promise<WagerTransaction[]>;
  create(tx: WagerTransaction): Promise<void>;
  update(tx: WagerTransaction): Promise<void>;
}