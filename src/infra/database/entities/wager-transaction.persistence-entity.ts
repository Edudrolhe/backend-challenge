import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';

@Entity({ tableName: 'wager_transactions' })
@Unique({ properties: ['providerId', 'externalTransactionId'] })
@Unique({ properties: ['idempotencyKey'] })
export class WagerTransactionPersistenceEntity {
  @PrimaryKey({ type: 'uuid' })
  id!: string;

  @Property({ type: 'string',  fieldName: 'provider_id' })
  providerId!: string;

  @Property({ type: 'string',  fieldName: 'external_transaction_id' })
  externalTransactionId!: string;

  @Property({ type: 'string',  fieldName: 'idempotency_key' })
  idempotencyKey!: string;

  @Property({ type: 'string',  fieldName: 'payload_hash', length: 64 })
  payloadHash!: string;

  @Property({ fieldName: 'wallet_id', type: 'uuid' })
  walletId!: string;

  @Property({ fieldName: 'player_id', type: 'uuid' })
  playerId!: string;

  @Property({ type: 'string',  fieldName: 'round_id' })
  roundId!: string;

  @Property({ type: 'string',  fieldName: 'game_id' })
  gameId!: string;

  @Property({ type: 'string',  fieldName: 'kind' })
  kind!: string;

  @Property({ fieldName: 'amount', type: 'numeric', precision: 20, scale: 2 })
  amount!: string;

  @Property({ type: 'string',  fieldName: 'currency', length: 3 })
  currency!: string;

  @Property({ type: 'string',  fieldName: 'reference_external_transaction_id', nullable: true })
  referenceExternalTransactionId?: string;

  @Property({ fieldName: 'reference_transaction_id', type: 'uuid', nullable: true })
  referenceTransactionId?: string;

  @Property({ type: 'string',  fieldName: 'status' })
  status!: string;

  @Property({ type: 'string',  fieldName: 'failure_code', nullable: true })
  failureCode?: string;

  @Property({ fieldName: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Property({ fieldName: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt?: Date;
}