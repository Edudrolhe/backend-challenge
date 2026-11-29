import { EntityManager } from '@mikro-orm/postgresql';

import { WagerTransaction } from '@domain/wager-transaction/wager-transaction.entity.js';
import { WagerTransactionRepository } from '@domain/wager-transaction/wager-transaction.repository.js';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind.js';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status.js';

import { WagerTransactionPersistenceEntity } from '../entities/wager-transaction.persistence-entity.js';
import { WagerTransactionMapper } from '../mappers/wager-transaction.mapper.js';

export class WagerTransactionRepositoryImpl implements WagerTransactionRepository {
  constructor(private readonly em: EntityManager) {}

  async findById(id: string): Promise<WagerTransaction | null> {
    const entity = await this.em.findOne(WagerTransactionPersistenceEntity, { id });
    return entity ? WagerTransactionMapper.toDomain(entity) : null;
  }

  async findByIdempotencyKey(key: string): Promise<WagerTransaction | null> {
    const entity = await this.em.findOne(WagerTransactionPersistenceEntity, { idempotencyKey: key });
    return entity ? WagerTransactionMapper.toDomain(entity) : null;
  }

  async findByExternal(providerId: string, extId: string): Promise<WagerTransaction | null> {
    const entity = await this.em.findOne(WagerTransactionPersistenceEntity, {
      providerId,
      externalTransactionId: extId,
    });
    return entity ? WagerTransactionMapper.toDomain(entity) : null;
  }

  async findProcessedByReference(referenceTransactionId: string, kind: WagerTransactionKind): Promise<WagerTransaction | null> {
    const entity = await this.em.findOne(WagerTransactionPersistenceEntity, {
      referenceTransactionId,
      kind,
      status: WagerTransactionStatus.Processed,
    });
    return entity ? WagerTransactionMapper.toDomain(entity) : null;
  }

  async findPendingReference(limit: number): Promise<WagerTransaction[]> {
    const rows = await this.em.find(
      WagerTransactionPersistenceEntity,
      { status: WagerTransactionStatus.PendingReference },
      { orderBy: { createdAt: 'asc' }, limit },
    );
    return rows.map(WagerTransactionMapper.toDomain);
  }

  async create(tx: WagerTransaction): Promise<void> {
    const entity = WagerTransactionMapper.toPersistence(tx);
    this.em.persist(entity);
    await this.em.flush();
  }

  async update(tx: WagerTransaction): Promise<void> {
    const entity = WagerTransactionMapper.toPersistence(tx);
    await this.em.nativeUpdate(
      WagerTransactionPersistenceEntity,
      { id: tx.id },
      {
        status: entity.status,
        referenceTransactionId: entity.referenceTransactionId,
        failureCode: entity.failureCode,
        processedAt: entity.processedAt,
      },
    );
  }
}
