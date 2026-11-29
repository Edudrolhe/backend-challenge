import { Entity, PrimaryKey } from '@mikro-orm/core';

@Entity({ tableName: 'inbox_messages' })
export class InboxPersistenceEntity {
  @PrimaryKey()
  id!: string;
}
