import { describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';

import { Money } from '@shared/domain/value-objects/money';
import { Wallet } from '@domain/wallet/wallet.entity';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { LedgerRepositoryImpl } from '@infra/database/repositories/ledger.repository.impl';
import { OutboxRepositoryImpl } from '@infra/database/repositories/outbox.repository.impl';
import { WagerTransactionRepositoryImpl } from '@infra/database/repositories/wager-transaction.repository.impl';
import { WalletRepositoryImpl } from '@infra/database/repositories/wallet.repository.impl';
import { ProcessWagerTransactionUseCase } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case';

import { freshDb } from '../integration/setup.js';

describe('concorrência: 50 envios paralelos da mesma aposta', () => {
  test('um único débito', async () => {
    const orm = await freshDb();
    const uow = new MikroOrmUnitOfWork(orm.em.fork());
    const wallets = (em: any) => new WalletRepositoryImpl(em);
    const txs = (em: any) => new WagerTransactionRepositoryImpl(em);
    const ledger = (em: any) => new LedgerRepositoryImpl(em);
    const outbox = (em: any) => new OutboxRepositoryImpl(em);
    const uc = new ProcessWagerTransactionUseCase(uow, wallets, txs, ledger, outbox);

    const walletId = randomUUID();
    await uow.run(async (em) =>
      wallets(em).create(Wallet.open({
        id: walletId,
        playerId: randomUUID(),
        initialBalance: Money.from({ amount: '100.00', currency: 'BRL' }),
      })),
    );

    const input = {
      providerId: 'p',
      externalTransactionId: 'e1',
      idempotencyKey: 'p:e1',
      playerId: randomUUID(),
      walletId,
      roundId: 'r',
      gameId: 'g',
      kind: WagerTransactionKind.Bet,
      money: { amount: '10.00', currency: 'BRL' },
    };

    const results = await Promise.all(
      Array.from({ length: 50 }, () => uc.execute(input)),
    );

    const processed = results.filter((r) => r.status === WagerTransactionStatus.Processed).length;
    expect(processed).toBeGreaterThanOrEqual(1);

    const conn = orm.em.getConnection();
    const [w] = await conn.execute<{ balance: string }[]>(`SELECT balance FROM wallets WHERE id = ?`, [walletId]);
    expect(Number(w?.balance)).toBe(90);
    const [l] = await conn.execute<{ count: string }[]>(
      `SELECT count(*) FROM wallet_ledger_entries WHERE wallet_id = ?`,
      [walletId],
    );
    expect(Number(l?.count ?? 0)).toBe(1);
    await orm.close(true);
  });
});
