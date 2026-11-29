import { describe, expect, test } from 'bun:test';
import { randomUUID } from 'crypto';
import { freshDb } from './setup';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { InboxRepositoryImpl } from '@infra/database/repositories/inbox.repository.impl';
import { InboxMessage } from '@domain/inbox/inbox-message.entity';

describe('inbox dedup', () => {
  test('mesma messageId não reprocessa', async () => {
    const orm = await freshDb();
    const uow = new MikroOrmUnitOfWork(orm.em.fork());
    const inbox = (em: any) => new InboxRepositoryImpl(em);
    const messageId = randomUUID();

    await uow.run(async (em) => {
      const repo = inbox(em);
      const msg = InboxMessage.receive({
        messageId, consumerName: 'test', payloadHash: 'h', receivedAt: new Date(),
      });
      msg.markProcessed(new Date());
      await repo.save(msg);
    });

    await uow.run(async (em) => {
      const repo = inbox(em);
      const found = await repo.find('test', messageId);
      expect(found?.isProcessed()).toBe(true);
    });

    const cnt = await orm.em.getConnection().execute(
      `SELECT count(*) FROM inbox_messages WHERE message_id = ?`, [messageId]);
    expect(Number(cnt[0]?.count ?? 0)).toBe(1);
    await orm.close(true);
  });
});