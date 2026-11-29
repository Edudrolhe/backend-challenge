import { Entity, PrimaryKey } from '@mikro-orm/core';

@Entity({ tableName: 'wallets' })
export class WalletPersistenceEntity {
  @PrimaryKey()
  id!: string;
}
