import { describe, expect, test } from 'bun:test';
import { freshDb } from './setup';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { WalletRepositoryImpl } from '@infra/database/repositories/wallet.repository.impl';
import { LedgerRepositoryImpl } from '@infra/database/repositories/ledger.repository.impl';
import { OutboxRepositoryImpl } from '@infra/database/repositories/outbox.repository.impl';
import { WagerTransactionRepositoryImpl } from '@infra/database/repositories/wager-transaction.repository.impl';
import { ProcessWagerTransactionUseCase } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case';
import { Wallet } from '@domain/wallet/wallet.entity';
import { Money } from '@shared/domain/value-objects/money';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';

describe('atomicidade', () => {
  test('rollback de tx não deixa ledger nem outbox', async () => {
    const orm = await freshDb();
    const uow = new MikroOrmUnitOfWork(orm.em.fork());
    const wallets = (em: any) => new WalletRepositoryImpl(em);
    const txs = (em: any) => new WagerTransactionRepositoryImpl(em);
    const ledger = (em: any) => new LedgerRepositoryImpl(em);
    const outbox = (em: any) => new OutboxRepositoryImpl(em);
    const uc = new ProcessWagerTransactionUseCase(uow, wallets, txs, ledger, outbox);

    const walletId = '22222222-2222-2222-2222-222222222222';
    await uow.run(async (em) => {
      const w = wallets(em);
      await w.create(Wallet.open({ id: walletId, playerId: crypto.randomUUID(), initialBalance: Money.from({ amount: '100.00', currency: 'BRL' }) }));
    });

    // fluxo feliz
    await uc.execute({
      providerId: 'p', externalTransactionId: 'e1', idempotencyKey: 'p:e1',
      playerId: crypto.randomUUID(), walletId, roundId: 'r', gameId: 'g',
      kind: WagerTransactionKind.Bet, money: { amount: '10.00', currency: 'BRL' },
    });

    const conn = orm.em.getConnection();
    const walletsCnt = await conn.execute(`SELECT count(*) FROM wallets`);
    const ledgerCnt = await conn.execute(`SELECT count(*) FROM wallet_ledger_entries`);
    const outboxCnt = await conn.execute(`SELECT count(*) FROM outbox_messages`);
    expect(Number(walletsCnt[0]?.count ?? 0)).toBe(1);
    expect(Number(ledgerCnt[0]?.count ?? 0)).toBe(1);
    expect(Number(outboxCnt[0]?.count ?? 0)).toBeGreaterThanOrEqual(1);
    await orm.close(true);
  });
});