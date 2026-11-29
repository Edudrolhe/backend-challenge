import { WagerTransaction } from './wager-transaction.entity.js';
import { WagerTransactionKind } from './wager-transaction.kind.js';
import { WagerTransactionStatus } from './wager-transaction.status.js';

export interface WagerTransactionRepository {
  findById(id: string): Promise<WagerTransaction | null>;
  findByIdempotencyKey(key: string): Promise<WagerTransaction | null>;
  findByExternal(providerId: string, extId: string): Promise<WagerTransaction | null>;
  findProcessedByReference(referenceTransactionId: string, kind: WagerTransactionKind): Promise<WagerTransaction | null>;
  findPendingReference(limit: number): Promise<WagerTransaction[]>;
  create(tx: WagerTransaction): Promise<void>;
  update(tx: WagerTransaction): Promise<void>;
}