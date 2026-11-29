import { MikroORM } from '@mikro-orm/postgresql';
import { mikroOrmConfig } from '@infra/database/mikro-orm.config';

export async function freshDb(): Promise<MikroORM> {
  const orm = await MikroORM.init(mikroOrmConfig);
  await orm.getMigrator().up();
  // limpa tabelas entre testes (ordem respeita FKs)
  await orm.em.getConnection().execute(`
    TRUNCATE wallet_ledger_entries, wager_transactions, outbox_messages,
             inbox_messages, wallets RESTART IDENTITY CASCADE;
  `);
  return orm;
}