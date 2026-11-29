import { FailureCode } from '@shared/domain/types/failure-code';
import { WagerTransaction } from '@domain/wager-transaction/wager-transaction.entity';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionRepository } from '@domain/wager-transaction/wager-transaction.repository';
import { ProcessWagerTransactionUseCase } from '../process-wager-transaction/process-wager-transaction.use-case.js';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { OutboxMessage } from '@domain/outbox/outbox-message.entity';
import { OutboxRepository } from '@domain/outbox/outbox.repository';
import { WagerTransactionRejected } from '@domain/events/wager-transaction-rejected';
import { randomUUID } from 'crypto';

export interface ReprocessConfig {
  maxAttempts: number;          // ex.: 10
  ttlHours: number;             // ex.: 24
}

export class ReprocessPendingReferenceUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly transactions: (em: any) => WagerTransactionRepository,
    private readonly outbox: (em: any) => OutboxRepository,
    private readonly process: ProcessWagerTransactionUseCase,
    private readonly config: ReprocessConfig,
  ) {}

  async execute(limit = 50): Promise<{ retried: number; expired: number }> {
    const due: WagerTransaction[] = await this.uow.run(async (em) =>
      this.transactions(em).findPendingReference(limit),
    );

    let retried = 0;
    let expired = 0;
    const now = new Date();
    const ttlMs = this.config.ttlHours * 3600 * 1000;

    for (const tx of due) {
      const ageMs = now.getTime() - tx.createdAt.getTime();
      if (ageMs > ttlMs) {
        await this.expire(tx);
        expired += 1;
        continue;
      }
      try {
        await this.process.execute({
          providerId: tx.providerId,
          externalTransactionId: tx.externalTransactionId,
          idempotencyKey: tx.idempotencyKey,
          playerId: tx.playerId,
          walletId: tx.walletId,
          roundId: tx.roundId,
          gameId: tx.gameId,
          kind: tx.kind,
          money: tx.money.toJSON(),
          referenceExternalTransactionId: tx.referenceExternalTransactionId,
          correlationId: tx.id,
        });
        retried += 1;
      } catch {
        
      }
    }
    return { retried, expired };
  }

  private async expire(tx: WagerTransaction): Promise<void> {
    await this.uow.run(async (em) => {
      const txs = this.transactions(em);
      const outbox = this.outbox(em);
      tx.reject(FailureCode.PENDING_REFERENCE_EXPIRED);
      await txs.update(tx);
      await outbox.save(OutboxMessage.enqueue(
        WagerTransactionRejected.from({
          eventId: randomUUID(),
          aggregateId: tx.id,
          correlationId: tx.id,
          occurredAt: new Date(),
          data: {
            transactionId: tx.id,
            providerId: tx.providerId,
            externalTransactionId: tx.externalTransactionId,
            walletId: tx.walletId,
            kind: tx.kind,
            money: tx.money.toJSON(),
            failureCode: FailureCode.PENDING_REFERENCE_EXPIRED,
          },
        }),
      ));
    });
  }
}