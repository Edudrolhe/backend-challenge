import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';

@Entity({ tableName: 'inbox_messages' })
@Unique({ properties: ['consumerName', 'messageId'] })
export class InboxPersistenceEntity {
  @PrimaryKey({ type: 'uuid' })
  id!: string;

  @Property({ type: 'string',  fieldName: 'message_id' })
  messageId!: string;

  @Property({ type: 'string',  fieldName: 'consumer_name' })
  consumerName!: string;

  @Property({ type: 'string',  fieldName: 'payload_hash', length: 64 })
  payloadHash!: string;

  @Property({ fieldName: 'received_at', type: 'timestamptz' })
  receivedAt!: Date;

  @Property({ fieldName: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt?: Date;
}