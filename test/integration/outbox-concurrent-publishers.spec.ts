import { describe, expect, test } from 'bun:test';
import { randomUUID } from 'crypto';
import { freshDb } from './setup';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { OutboxRepositoryImpl } from '@infra/database/repositories/outbox.repository.impl';
import { OutboxMessage } from '@domain/outbox/outbox-message.entity';

describe('outbox concurrent', () => {
  test('dois publishers, um evento', async () => {
    const orm = await freshDb();
    const uow1 = new MikroOrmUnitOfWork(orm.em.fork());
    const uow2 = new MikroOrmUnitOfWork(orm.em.fork());
    const outbox = (em: any) => new OutboxRepositoryImpl(em);

    await uow1.run(async (em) => {
      const repo = outbox(em);
      const msg = new (OutboxMessage as any)(randomUUID(), 'agg', 'Test',
        { x: 1 }, new Date(), 0);
      await repo.save(msg);
    });

    const [a, b] = await Promise.all([
      uow1.run(async (em) => outbox(em).findDue(10)),
      uow2.run(async (em) => outbox(em).findDue(10)),
    ]);

    // SKIP LOCKED deve impedir que ambos peguem o mesmo evento
    expect(a.length + b.length).toBe(1);
    await orm.close(true);
  });
});