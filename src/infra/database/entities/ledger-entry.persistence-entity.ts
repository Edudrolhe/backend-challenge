import { Entity, PrimaryKey } from '@mikro-orm/core';

@Entity({ tableName: 'ledger_entries' })
export class LedgerEntryPersistenceEntity {
  @PrimaryKey()
  id!: string;
}
