import { EntityManager } from '@mikro-orm/postgresql';

import { OutboxMessage } from '@domain/outbox/outbox-message.entity.js';
import { OutboxRepository } from '@domain/outbox/outbox.repository.js';

import { OutboxPersistenceEntity } from '../entities/outbox.persistence-entity.js';

type OutboxRow = {
  id: string;
  aggregate_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  occurred_at: Date;
  attempts: number;
  next_attempt_at: Date | null;
  published_at: Date | null;
};

export class OutboxRepositoryImpl implements OutboxRepository {
  constructor(private readonly em: EntityManager) {}

  async save(msg: OutboxMessage): Promise<void> {
    const entity = new OutboxPersistenceEntity();
    entity.id = msg.id;
    entity.aggregateId = msg.aggregateId;
    entity.eventType = msg.eventType;
    entity.payload = msg.payload as Record<string, unknown>;
    entity.occurredAt = msg.occurredAt;
    entity.attempts = msg.attempts;
    entity.nextAttemptAt = msg.nextAttemptAt;
    entity.publishedAt = msg.publishedAt;
    this.em.persist(entity);
    await this.em.flush();
  }

  async findDue(limit: number): Promise<OutboxMessage[]> {
    const now = new Date();
    const conn = this.em.getTransactionContext() ?? this.em.getConnection().getKnex();
    const result = await conn.raw(
      `SELECT *
       FROM outbox_messages
       WHERE published_at IS NULL
         AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
       ORDER BY occurred_at ASC
       LIMIT ?
       FOR UPDATE SKIP LOCKED`,
      [now, limit],
    );
    const rows = (result.rows ?? result) as OutboxRow[];

    return rows.map((row) =>
      OutboxMessage.rehydrate({
        id: row.id,
        aggregateId: row.aggregate_id,
        eventType: row.event_type,
        payload: row.payload,
        occurredAt: new Date(row.occurred_at),
        attempts: row.attempts,
        nextAttemptAt: row.next_attempt_at ? new Date(row.next_attempt_at) : undefined,
        publishedAt: row.published_at ? new Date(row.published_at) : undefined,
      }),
    );
  }

  async update(msg: OutboxMessage): Promise<void> {
    await this.em.nativeUpdate(
      OutboxPersistenceEntity,
      { id: msg.id },
      {
        attempts: msg.attempts,
        nextAttemptAt: msg.nextAttemptAt,
        publishedAt: msg.publishedAt,
      },
    );
  }
}
