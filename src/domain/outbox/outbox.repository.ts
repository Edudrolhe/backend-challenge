import { OutboxMessage } from './outbox-message.entity.js';

export interface OutboxRepository {
  save(msg: OutboxMessage): Promise<void>;
  findDue(limit: number): Promise<OutboxMessage[]>;
  update(msg: OutboxMessage): Promise<void>;
}