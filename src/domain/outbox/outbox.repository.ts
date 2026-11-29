import { OutboxMessage } from './outbox-message.entity';

export interface OutboxRepository {
  save(msg: OutboxMessage): Promise<void>;
  findDue(limit: number): Promise<OutboxMessage[]>;
  update(msg: OutboxMessage): Promise<void>;
}