import { Entity, PrimaryKey } from '@mikro-orm/core';

@Entity({ tableName: 'wager_transactions' })
export class WagerTransactionPersistenceEntity {
  @PrimaryKey()
  id!: string;
}
