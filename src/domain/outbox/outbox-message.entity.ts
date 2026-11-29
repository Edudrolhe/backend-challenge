import type { IntegrationEvent } from '@domain/events/integration-event';

export interface OutboxMessageState {
  id: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, unknown>;
  occurredAt: Date;
  attempts: number;
  nextAttemptAt?: Date;
  publishedAt?: Date;
}

export class OutboxMessage {
  private constructor(
    public readonly id: string,
    public readonly aggregateId: string,
    public readonly eventType: string,
    public readonly payload: Readonly<Record<string, unknown>>,
    public readonly occurredAt: Date,
    private _attempts: number,
    private _nextAttemptAt?: Date,
    private _publishedAt?: Date,
  ) {}

  static enqueue(event: IntegrationEvent<unknown>): OutboxMessage {
    const j = event.toJSON();
    return new OutboxMessage(
      j.eventId,
      j.aggregateId,
      j.eventType,
      j.data as Record<string, unknown>,
      new Date(j.occurredAt),
      0,
    );
  }
  static rehydrate(s: OutboxMessageState): OutboxMessage {
    return new OutboxMessage(
      s.id, s.aggregateId, s.eventType, s.payload, s.occurredAt,
      s.attempts, s.nextAttemptAt, s.publishedAt,
    );
  }
  get attempts() { return this._attempts; }
  get nextAttemptAt() { return this._nextAttemptAt; }
  get publishedAt() { return this._publishedAt; }
  isPending(): boolean { return !this._publishedAt; }
  isDue(now: Date): boolean {
    return this.isPending() && (!this._nextAttemptAt || this._nextAttemptAt <= now);
  }
  markPublished(at: Date): void { this._publishedAt = at; }
  scheduleRetry(now: Date): void {
    this._attempts += 1;
    const delayMs = Math.min(1000 * 2 ** this._attempts, 60_000);
    this._nextAttemptAt = new Date(now.getTime() + delayMs);
  }
}