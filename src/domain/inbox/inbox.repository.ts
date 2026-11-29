import { InboxMessage } from './inbox-message.entity.js';

export interface InboxRepository {
  find(consumerName: string, messageId: string): Promise<InboxMessage | null>;
  save(msg: InboxMessage): Promise<void>;
}