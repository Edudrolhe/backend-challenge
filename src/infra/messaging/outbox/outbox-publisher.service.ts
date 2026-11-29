import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OutboxRepository } from '@domain/outbox/outbox.repository';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { loadEnv } from '@shared/infra/config/env.schema';
import { SqsClient } from '../sqs/sqs.client.js';

const PUBLISHER_NAME = 'outbox-publisher';
const BATCH = 50;
const INTERVAL_MS = 1000;

@Injectable()
export class OutboxPublisherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisherService.name);
  private readonly env = loadEnv();
  private sqs!: SqsClient;
  private running = false;
  private loopPromise?: Promise<void>;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly outbox: (em: any) => OutboxRepository,
  ) {}

  onModuleInit(): void {
    if (!this.env.SQS_QUEUE_URL) {
      this.logger.warn('SQS_QUEUE_URL not set — outbox publisher disabled');
      return;
    }
    this.sqs = new SqsClient({
      region: this.env.AWS_REGION,
      endpoint: this.env.AWS_ENDPOINT,
      accessKeyId: this.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: this.env.AWS_SECRET_ACCESS_KEY,
    });
    this.running = true;
    this.loopPromise = this.loop();
    this.logger.log(`Outbox publisher started (publisher=${PUBLISHER_NAME})`);
  }

  async onModuleDestroy(): Promise<void> {
    this.running = false;
    await this.loopPromise;
  }

  private async loop(): Promise<void> {
    while (this.running) {
      try {
        const published = await this.drain();
        if (published === 0) {
          await new Promise((r) => setTimeout(r, INTERVAL_MS));
        }
      } catch (e) {
        this.logger.error(`publisher error: ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, INTERVAL_MS));
      }
    }
  }

  private async drain(): Promise<number> {
    return this.uow.run(async (em) => {
      const repo = this.outbox(em);
      const due = await repo.findDue(BATCH);
      let ok = 0;
      const now = new Date();
      for (const msg of due) {
        try {
          const body = JSON.stringify({
            eventId: msg.id,
            eventType: msg.eventType,
            payload: msg.payload,
            occurredAt: msg.occurredAt.toISOString(),
          });
          await this.sqs.send(
            this.env.SQS_QUEUE_URL!,
            body,
            msg.aggregateId,
            msg.id,
          );
          msg.markPublished(now);
          await repo.update(msg);
          ok += 1;
        } catch (e) {
          msg.scheduleRetry(now);
          await repo.update(msg);
          this.logger.warn(`publish retry for ${msg.id}: ${(e as Error).message}`);
        }
      }
      return ok;
    });
  }
}