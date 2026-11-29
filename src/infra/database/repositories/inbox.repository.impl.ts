import { EntityManager } from '@mikro-orm/postgresql';
import { randomUUID } from 'node:crypto';

import { InboxMessage } from '@domain/inbox/inbox-message.entity.js';
import { InboxRepository } from '@domain/inbox/inbox.repository.js';

import { InboxPersistenceEntity } from '../entities/inbox.persistence-entity.js';

export class InboxRepositoryImpl implements InboxRepository {
  constructor(private readonly em: EntityManager) {}

  async find(consumerName: string, messageId: string): Promise<InboxMessage | null> {
    const entity = await this.em.findOne(InboxPersistenceEntity, { consumerName, messageId });
    if (!entity) return null;

    return InboxMessage.rehydrate({
      messageId: entity.messageId,
      consumerName: entity.consumerName,
      payloadHash: entity.payloadHash,
      receivedAt: entity.receivedAt,
      processedAt: entity.processedAt,
    });
  }

  async save(msg: InboxMessage): Promise<void> {
    const existing = await this.em.findOne(InboxPersistenceEntity, {
      consumerName: msg.consumerName,
      messageId: msg.messageId,
    });

    if (existing) {
      existing.processedAt = msg.processedAt;
    } else {
      const entity = new InboxPersistenceEntity();
      entity.id = randomUUID();
      entity.messageId = msg.messageId;
      entity.consumerName = msg.consumerName;
      entity.payloadHash = msg.payloadHash;
      entity.receivedAt = msg.receivedAt;
      entity.processedAt = msg.processedAt;
      this.em.persist(entity);
    }

    await this.em.flush();
  }
}
