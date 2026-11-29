import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { ProcessWagerTransactionUseCase } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case.js';
import { InboxMessage } from '@domain/inbox/inbox-message.entity.js';
import { InboxRepository } from '@domain/inbox/inbox.repository.js';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';
import { loadEnv } from '@shared/infra/config/env.schema.js';
import { PayloadHashService } from '@app/services/payload-hash.service.js';

import { SqsClient } from './sqs.client.js';
import { DlqHandler } from './dlq.handler.js';
import { VisibilityManager } from './visibility-manager.js';

const CONSUMER_NAME = 'wager-transaction-consumer';
const MAX_ATTEMPTS = 5;

interface WagerMessage {
  messageId: string;
  type: 'WagerTransactionRequested';
  occurredAt: string;
  data: {
    providerId: string;
    externalTransactionId: string;
    idempotencyKey: string;
    playerId: string;
    walletId: string;
    roundId: string;
    gameId: string;
    kind: string;
    money: { amount: string; currency: string };
    referenceExternalTransactionId?: string;
  };
}

@Injectable()
export class WagerTransactionConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WagerTransactionConsumer.name);
  private readonly env = loadEnv();
  private sqs!: SqsClient;
  private dlq!: DlqHandler;
  private visibility = new VisibilityManager();
  private running = false;
  private loopPromise?: Promise<void>;

  constructor(
    private readonly process: ProcessWagerTransactionUseCase,
    private readonly uow: MikroOrmUnitOfWork,
    @Inject('InboxRepoFactory')
    private readonly inbox: (em: any) => InboxRepository,
  ) {}

  onModuleInit(): void {
    if (!this.env.SQS_QUEUE_URL) {
      this.logger.warn('SQS_QUEUE_URL not configured — consumer disabled');
      return;
    }
    this.sqs = new SqsClient({
      region: this.env.AWS_REGION,
      endpoint: this.env.AWS_ENDPOINT,
      accessKeyId: this.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: this.env.AWS_SECRET_ACCESS_KEY,
    });
    this.dlq = new DlqHandler(this.sqs, this.env.SQS_DLQ_URL!);
    this.running = true;
    this.loopPromise = this.loop();
    this.logger.log('WagerTransactionConsumer started');
  }

  async onModuleDestroy(): Promise<void> {
    this.running = false;
    await this.visibility.stop(this.sqs);
    await this.loopPromise;
    this.logger.log('WagerTransactionConsumer stopped');
  }

  private async loop(): Promise<void> {
    while (this.running) {
      try {
        const msgs = await this.sqs.receive(this.env.SQS_QUEUE_URL!);
        for (const m of msgs) {
          if (!this.running) break;
          await this.handle(m);
        }
      } catch (e) {
        this.logger.error(`receive error: ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  private async handle(m: { id: string; body: string; receipt: string }): Promise<void> {
    this.visibility.track(m.receipt, this.env.SQS_QUEUE_URL!);
    let parsed: WagerMessage;
    try {
      parsed = JSON.parse(m.body);
    } catch {
      this.logger.error(`invalid JSON from SQS: ${m.id}`);
      await this.sqs.ack(this.env.SQS_QUEUE_URL!, m.receipt);
      this.visibility.untrack(m.receipt);
      return;
    }

    if (parsed?.type !== 'WagerTransactionRequested' || !parsed?.data?.providerId) {
      this.logger.warn(`ignoring unsupported SQS message: ${m.id}`);
      await this.sqs.ack(this.env.SQS_QUEUE_URL!, m.receipt);
      this.visibility.untrack(m.receipt);
      return;
    }

    const payloadHash = PayloadHashService.compute({
      providerId: parsed.data.providerId,
      externalTransactionId: parsed.data.externalTransactionId,
      playerId: parsed.data.playerId,
      walletId: parsed.data.walletId,
      roundId: parsed.data.roundId,
      gameId: parsed.data.gameId,
      kind: parsed.data.kind,
      amount: parsed.data.money.amount,
      currency: parsed.data.money.currency,
      referenceExternalTransactionId: parsed.data.referenceExternalTransactionId,
    });

    try {
      // INBOX: dedup persistente por (consumer, messageId)
      const already = await this.uow.run(async (em) => {
        const repo = this.inbox(em);
        const found = await repo.find(CONSUMER_NAME, parsed.messageId);
        if (found?.isProcessed()) return true;

        // use case já faz idempotência por idempotencyKey
        await this.process.execute({
          messageId: parsed.messageId,
          providerId: parsed.data.providerId,
          externalTransactionId: parsed.data.externalTransactionId,
          idempotencyKey: parsed.data.idempotencyKey,
          playerId: parsed.data.playerId,
          walletId: parsed.data.walletId,
          roundId: parsed.data.roundId,
          gameId: parsed.data.gameId,
          kind: parsed.data.kind as any,
          money: parsed.data.money,
          referenceExternalTransactionId: parsed.data.referenceExternalTransactionId,
          correlationId: parsed.messageId,
        }, em);

        const msg = found ?? InboxMessage.receive({
          messageId: parsed.messageId,
          consumerName: CONSUMER_NAME,
          payloadHash,
          receivedAt: new Date(),
        });
        msg.markProcessed(new Date());
        await repo.save(msg);
        return false;
      });

      if (already) {
        this.logger.debug(`duplicate message ${parsed.messageId} skipped`);
      }

      // ACK APÓS COMMIT (o uow.run já commitou)
      await this.sqs.ack(this.env.SQS_QUEUE_URL!, m.receipt);
      this.visibility.untrack(m.receipt);
    } catch (e) {
      const attempts = Number((e as any)?.attempts ?? 1);
      const isBusiness = (e as any)?.code && !['INFRA_UNAVAILABLE'].includes((e as any).code);
      if (isBusiness) {
        // erro de negócio → terminal; ack para não reprocessar
        this.logger.warn(`business reject for ${parsed.messageId}: ${(e as Error).message}`);
        await this.sqs.ack(this.env.SQS_QUEUE_URL!, m.receipt);
        this.visibility.untrack(m.receipt);
        return;
      }
      if (attempts >= MAX_ATTEMPTS) {
        await this.dlq.send({ body: m.body, id: parsed.messageId, attempts });
        await this.sqs.ack(this.env.SQS_QUEUE_URL!, m.receipt);
        this.visibility.untrack(m.receipt);
        this.logger.error(`moved ${parsed.messageId} to DLQ after ${attempts} attempts`);
        return;
      }
      // transitório → devolve visibilidade para retry (backoff exponencial)
      const backoff = Math.min(2 ** attempts * 5, 300);
      await this.sqs.nack(this.env.SQS_QUEUE_URL!, m.receipt, backoff);
      this.visibility.untrack(m.receipt);
      this.logger.warn(`retry ${parsed.messageId} in ${backoff}s (${(e as Error).message})`);
    }
  }
}