import { Entity, PrimaryKey } from '@mikro-orm/core';

@Entity({ tableName: 'outbox_messages' })
export class OutboxPersistenceEntity {
  @PrimaryKey()
  id!: string;
}
