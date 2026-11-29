import { createHash, randomUUID } from 'crypto';
import { Money } from '@shared/domain/value-objects/money';
import { Wallet } from '@domain/wallet/wallet.entity';
import { WalletLedgerEntry } from '@domain/ledger/wallet-ledger-entry.entity';
import { LedgerDirection } from '@domain/ledger/ledger-direction';
import { OutboxMessage } from '@domain/outbox/outbox-message.entity';
import { WalletBalanceChanged } from '@domain/events/wallet-balance-changed';
import { WagerTransaction } from '@domain/wager-transaction/wager-transaction.entity.js';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind.js';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status.js';
import { WalletRepository } from '@domain/wallet/wallet.repository';
import { WalletLedgerRepository } from '@domain/ledger/wallet-ledger.repository';
import { OutboxRepository } from '@domain/outbox/outbox.repository';
import { WagerTransactionRepository } from '@domain/wager-transaction/wager-transaction.repository.js';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { CreateWalletInput, CreateWalletOutput } from './create-wallet.dto.js';

export class WalletAlreadyExistsError extends Error {
  constructor() { super('Wallet already exists for player+currency'); }
}

export class CreateWalletUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: any) => WalletRepository,
    private readonly ledger: (em: any) => WalletLedgerRepository,
    private readonly outbox: (em: any) => OutboxRepository,
    private readonly txs: (em: any) => WagerTransactionRepository,
  ) {}

  async execute(input: CreateWalletInput): Promise<CreateWalletOutput> {
    const money = Money.from(input.initialBalance);

    return this.uow.run(async (em) => {
      const wallets = this.wallets(em);
      const ledger = this.ledger(em);
      const outbox = this.outbox(em);
      const txs = this.txs(em);

      const existing = await wallets.findByPlayerAndCurrency(input.playerId, money.currency);
      if (existing) throw new WalletAlreadyExistsError();

      const wallet = Wallet.open({
        id: randomUUID(),
        playerId: input.playerId,
        initialBalance: money,
      });
      await wallets.create(wallet);

      if (money.isPositive()) {
        const openingTxId = randomUUID();
        const createdAt = new Date();
        const openingPayload = JSON.stringify({
          kind: WagerTransactionKind.Opening,
          walletId: wallet.id,
          playerId: input.playerId,
          amount: money.toJSON().amount,
          currency: money.toJSON().currency,
        });
        const payloadHash = createHash('sha256').update(openingPayload).digest('hex');

        const openingTx = WagerTransaction.rehydrate({
          id: openingTxId,
          providerId: 'internal',
          externalTransactionId: `opening:${wallet.id}`,
          idempotencyKey: `opening:${wallet.id}`,
          payloadHash,
          walletId: wallet.id,
          playerId: input.playerId,
          roundId: `opening:${wallet.id}`,
          gameId: 'internal',
          kind: WagerTransactionKind.Opening,
          money,
          status: WagerTransactionStatus.Processed,
          createdAt,
          processedAt: createdAt,
        });
        await txs.create(openingTx);

        const entry = WalletLedgerEntry.create({
          id: randomUUID(),
          walletId: wallet.id,
          transactionId: openingTxId,
          direction: LedgerDirection.Credit,
          money,
          balanceBefore: Money.zero(money.currency),
          balanceAfter: money,
          createdAt,
        });
        await ledger.append(entry);

        const event = WalletBalanceChanged.from({
          eventId: randomUUID(),
          aggregateId: wallet.id,
          correlationId: openingTxId,
          occurredAt: new Date(),
          data: {
            walletId: wallet.id,
            transactionId: openingTxId,
            direction: LedgerDirection.Credit,
            money: money.toJSON(),
            balanceBefore: Money.zero(money.currency).toJSON(),
            balanceAfter: money.toJSON(),
            walletVersion: wallet.version,
          },
        });
        await outbox.save(OutboxMessage.enqueue(event));
      }

      return {
        id: wallet.id,
        playerId: wallet.playerId,
        balance: wallet.balance.toJSON(),
        version: wallet.version,
      };
    });
  }
}