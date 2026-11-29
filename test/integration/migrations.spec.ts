import { describe, expect, test } from 'bun:test';

import { freshDb } from './setup.js';

describe('migrations', () => {
  test('aplica migrations e expõe tabelas principais', async () => {
    const orm = await freshDb();
    const conn = orm.em.getConnection();
    const tables = await conn.execute<{ tablename: string }[]>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );

    const names = tables.map((t) => t.tablename);
    expect(names).toContain('wallets');
    expect(names).toContain('wager_transactions');
    expect(names).toContain('wallet_ledger_entries');
    expect(names).toContain('inbox_messages');
    expect(names).toContain('outbox_messages');

    await orm.close(true);
  });
});
