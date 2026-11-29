import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';

@Entity({ tableName: 'wallets' })
@Unique({ properties: ['playerId', 'currency'] })
export class WalletPersistenceEntity {
  @PrimaryKey({ type: 'uuid' })
  id!: string;

  @Property({ fieldName: 'player_id', type: 'uuid' })
  playerId!: string;

  @Property({ type: 'string',  fieldName: 'currency', length: 3 })
  currency!: string;

  @Property({ fieldName: 'balance', type: 'numeric', precision: 20, scale: 2 })
  balance!: string;

  @Property({ fieldName: 'version', type: 'int' })
  version!: number;

  @Property({ fieldName: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Property({ fieldName: 'updated_at', type: 'timestamptz', onUpdate: () => new Date() })
  updatedAt!: Date;
}