import { randomUUID } from 'crypto';
import { Money } from '@shared/domain/value-objects/money';
import { FailureCode } from '@shared/domain/types/failure-code';
import { WagerTransaction, WagerTransactionState } from '@domain/wager-transaction/wager-transaction.entity';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { Wallet } from '@domain/wallet/wallet.entity';
import { WalletLedgerEntry } from '@domain/ledger/wallet-ledger-entry.entity';
import { LedgerDirection } from '@domain/ledger/ledger-direction';
import { OutboxMessage } from '@domain/outbox/outbox-message.entity';
import { WalletBalanceChanged } from '@domain/events/wallet-balance-changed';
import { WagerTransactionProcessed } from '@domain/events/wager-transaction-processed';
import { WagerTransactionRejected } from '@domain/events/wager-transaction-rejected';
import { WagerTransactionPendingReference } from '@domain/events/wager-transaction-pending-reference';
import { WagerRules } from '@domain/rules/wager-rules';
import { ReferenceRules } from '@domain/rules/reference-rules';
import { ReversalRules } from '@domain/rules/reversal-rules';
import { WalletRepository } from '@domain/wallet/wallet.repository';
import { WagerTransactionRepository } from '@domain/wager-transaction/wager-transaction.repository';
import { WalletLedgerRepository } from '@domain/ledger/wallet-ledger.repository';
import { OutboxRepository } from '@domain/outbox/outbox.repository';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { PayloadHashService } from '@app/services/payload-hash.service.js';
import { MetricsService } from '@infra/observability/metrics.service.js';
import { ProcessWagerTransactionInput, ProcessWagerTransactionOutput } from './process-wager-transaction.dto.js';

export class IdempotencyConflictError extends Error {
  readonly code = FailureCode.PAYLOAD_CONFLICT;
  constructor() { super('Idempotency key reused with different payload'); }
}

export class WalletNotFoundError extends Error {
  readonly code = FailureCode.WALLET_NOT_FOUND;
  constructor() { super('Wallet not found'); }
}

export class ProcessWagerTransactionUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: any) => WalletRepository,
    private readonly transactions: (em: any) => WagerTransactionRepository,
    private readonly ledger: (em: any) => WalletLedgerRepository,
    private readonly outbox: (em: any) => OutboxRepository,
    private readonly metrics?: MetricsService,
  ) {}

  async execute(input: ProcessWagerTransactionInput, existingEm?: any): Promise<ProcessWagerTransactionOutput> {
    const start = Date.now();
    const money = Money.from(input.money);
    const payloadHash = PayloadHashService.compute({
      providerId: input.providerId,
      externalTransactionId: input.externalTransactionId,
      playerId: input.playerId,
      walletId: input.walletId,
      roundId: input.roundId,
      gameId: input.gameId,
      kind: input.kind,
      amount: money.toJSON().amount,
      currency: money.currency,
      referenceExternalTransactionId: input.referenceExternalTransactionId,
    });

    const run = async (em: any): Promise<ProcessWagerTransactionOutput> => {
      const wallets = this.wallets(em);
      const txs = this.transactions(em);
      const ledger = this.ledger(em);
      const outbox = this.outbox(em);

      const done = (out: ProcessWagerTransactionOutput): ProcessWagerTransactionOutput => {
        this.metrics?.inc('wager_transaction', { status: String(out.status), kind: String(input.kind) });
        if (out.idempotentReplay) {
          this.metrics?.inc('wager_transaction_duplicate_detected', { kind: String(input.kind) });
        }
        this.metrics?.observeLatency(Date.now() - start);
        return out;
      };

      
      const existing = await txs.findByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        if (!existing.matchesPayload(payloadHash)) {
          throw new IdempotencyConflictError();
        }
        const wallet = await wallets.findById(existing.walletId);
        const entry = await ledger.findByWalletAndTransaction(existing.walletId, existing.id);
        const observedBalance = entry?.balanceAfter ?? wallet?.balance ?? Money.zero(money.currency);
        return done({
          transactionId: existing.id,
          status: existing.status,
          balance: observedBalance.toJSON(),
          idempotentReplay: true,
          failureCode: existing.failureCode,
        });
      }

      
      const wallet = await wallets.findByIdForUpdate(input.walletId);
      if (!wallet) throw new WalletNotFoundError();

      const existingAfterLock = await txs.findByIdempotencyKey(input.idempotencyKey);
      if (existingAfterLock) {
        if (!existingAfterLock.matchesPayload(payloadHash)) {
          throw new IdempotencyConflictError();
        }
        const entry = await ledger.findByWalletAndTransaction(existingAfterLock.walletId, existingAfterLock.id);
        const observedBalance = entry?.balanceAfter ?? wallet.balance;
        return done({
          transactionId: existingAfterLock.id,
          status: existingAfterLock.status,
          balance: observedBalance.toJSON(),
          idempotentReplay: true,
          failureCode: existingAfterLock.failureCode,
        });
      }

      
      const tx = WagerTransaction.create({
        id: randomUUID(),
        providerId: input.providerId,
        externalTransactionId: input.externalTransactionId,
        idempotencyKey: input.idempotencyKey,
        payloadHash,
        walletId: input.walletId,
        playerId: input.playerId,
        roundId: input.roundId,
        gameId: input.gameId,
        kind: input.kind,
        money,
        referenceExternalTransactionId: input.referenceExternalTransactionId,
        createdAt: new Date(),
      });

      
      let reference: WagerTransaction | null = null;
      if (WagerRules.requiresReference(input.kind)) {
        reference = await txs.findByExternal(
          input.providerId,
          input.referenceExternalTransactionId!,
        );
        if (!reference || reference.status !== WagerTransactionStatus.Processed) {
          tx.markPendingReference();
          await txs.create(tx);
          await outbox.save(OutboxMessage.enqueue(
            WagerTransactionPendingReference.from({
              eventId: randomUUID(),
              aggregateId: tx.id,
              correlationId: input.correlationId ?? tx.id,
              occurredAt: new Date(),
              data: {
                transactionId: tx.id,
                providerId: tx.providerId,
                externalTransactionId: tx.externalTransactionId,
                walletId: tx.walletId,
                referenceExternalTransactionId: input.referenceExternalTransactionId!,
              },
            }),
          ));
          return done({
            transactionId: tx.id,
            status: tx.status,
            balance: wallet.balance.toJSON(),
            idempotentReplay: false,
          });
        }

        
        const refCheck = ReferenceRules.validate(tx, reference);
        if (!refCheck.ok) {
          tx.reject(refCheck.failureCode!);
          await txs.create(tx);
          await outbox.save(OutboxMessage.enqueue(this.rejectedEvent(tx, input)));
          return done({
            transactionId: tx.id,
            status: tx.status,
            balance: wallet.balance.toJSON(),
            idempotentReplay: false,
            failureCode: tx.failureCode,
          });
        }

        
        const revCheck = ReversalRules.validate(tx, reference);
        if (!revCheck.ok) {
          tx.reject(revCheck.failureCode!);
          await txs.create(tx);
          await outbox.save(OutboxMessage.enqueue(this.rejectedEvent(tx, input)));
          return done({
            transactionId: tx.id,
            status: tx.status,
            balance: wallet.balance.toJSON(),
            idempotentReplay: false,
            failureCode: tx.failureCode,
          });
        }
        const priorReversal = await txs.findProcessedByReference(reference.id, tx.kind);
        if (priorReversal) {
          tx.reject(FailureCode.REFERENCE_ALREADY_REVERSED);
          await txs.create(tx);
          await outbox.save(OutboxMessage.enqueue(this.rejectedEvent(tx, input)));
          return done({
            transactionId: tx.id,
            status: tx.status,
            balance: wallet.balance.toJSON(),
            idempotentReplay: false,
            failureCode: tx.failureCode,
          });
        }
      }

      const effect = WagerRules.balanceEffect(tx, reference ?? undefined);
      let txCreated = false;
      if (effect.affectsBalance && effect.direction) {
        let change;
        try {
          change = effect.direction === LedgerDirection.Debit
            ? wallet.debit(money)
            : wallet.credit(money);
        } catch (e: any) {
          
          const failure = input.kind === WagerTransactionKind.Bet
            ? FailureCode.INSUFFICIENT_FUNDS
            : FailureCode.NEGATIVE_BALANCE_ON_REVERSAL;
          tx.reject(failure);
          await txs.create(tx);
          await wallets.save(wallet);
          await outbox.save(OutboxMessage.enqueue(this.rejectedEvent(tx, input)));
          return done({
            transactionId: tx.id,
            status: tx.status,
            balance: wallet.balance.toJSON(),
            idempotentReplay: false,
            failureCode: tx.failureCode,
          });
        }

        await txs.create(tx);
        txCreated = true;

        const entry = WalletLedgerEntry.create({
          id: randomUUID(),
          walletId: wallet.id,
          transactionId: tx.id,
          direction: effect.direction,
          money,
          balanceBefore: change.balanceBefore,
          balanceAfter: change.balanceAfter,
          createdAt: new Date(),
        });
        await ledger.append(entry);
        await wallets.save(wallet);

        await outbox.save(OutboxMessage.enqueue(
          WalletBalanceChanged.from({
            eventId: randomUUID(),
            aggregateId: wallet.id,
            correlationId: input.correlationId ?? tx.id,
            occurredAt: new Date(),
            data: {
              walletId: wallet.id,
              transactionId: tx.id,
              direction: effect.direction,
              money: money.toJSON(),
              balanceBefore: change.balanceBefore.toJSON(),
              balanceAfter: change.balanceAfter.toJSON(),
              walletVersion: wallet.version,
            },
          }),
        ));
      }

     
      tx.markProcessed(reference?.id, new Date());
      if (txCreated) {
        await txs.update(tx);
      } else {
        await txs.create(tx);
      }
      await outbox.save(OutboxMessage.enqueue(
        WagerTransactionProcessed.from({
          eventId: randomUUID(),
          aggregateId: tx.id,
          correlationId: input.correlationId ?? tx.id,
          occurredAt: new Date(),
          data: {
            transactionId: tx.id,
            providerId: tx.providerId,
            externalTransactionId: tx.externalTransactionId,
            walletId: tx.walletId,
            playerId: tx.playerId,
            kind: tx.kind,
            money: tx.money.toJSON(),
          },
        }),
      ));

      return done({
        transactionId: tx.id,
        status: tx.status,
        balance: wallet.balance.toJSON(),
        idempotentReplay: false,
      });
    };

    if (existingEm) return run(existingEm);
    return this.uow.run(run);
  }

  private rejectedEvent(tx: WagerTransaction, input: ProcessWagerTransactionInput) {
    return WagerTransactionRejected.from({
      eventId: randomUUID(),
      aggregateId: tx.id,
      correlationId: input.correlationId ?? tx.id,
      occurredAt: new Date(),
      data: {
        transactionId: tx.id,
        providerId: tx.providerId,
        externalTransactionId: tx.externalTransactionId,
        walletId: tx.walletId,
        kind: tx.kind,
        money: tx.money.toJSON(),
        failureCode: tx.failureCode!,
      },
    });
  }
}