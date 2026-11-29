import { defineConfig } from '@mikro-orm/postgresql';
import { Migrator } from '@mikro-orm/migrations';

import { InboxPersistenceEntity } from './entities/inbox.persistence-entity.js';
import { LedgerEntryPersistenceEntity } from './entities/ledger-entry.persistence-entity.js';
import { OutboxPersistenceEntity } from './entities/outbox.persistence-entity.js';
import { WagerTransactionPersistenceEntity } from './entities/wager-transaction.persistence-entity.js';
import { WalletPersistenceEntity } from './entities/wallet.persistence-entity.js';

const clientUrl = process.env.DATABASE_URL;
if (!clientUrl) {
  throw new Error('DATABASE_URL is required');
}

export const mikroOrmConfig = defineConfig({
  clientUrl,
  entities: [
    WalletPersistenceEntity,
    WagerTransactionPersistenceEntity,
    LedgerEntryPersistenceEntity,
    InboxPersistenceEntity,
    OutboxPersistenceEntity,
  ],
  extensions: [Migrator],
  migrations: {
    path: './migrations',
    pathTs: './migrations',
    transactional: true,
    allOrNothing: true,
  },
  debug: process.env.NODE_ENV === 'development',
});
