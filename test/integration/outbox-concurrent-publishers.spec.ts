import { describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';

import { OutboxMessage } from '@domain/outbox/outbox-message.entity.js';
import { MikroOrmUnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';
import { OutboxRepositoryImpl } from '@infra/database/repositories/outbox.repository.impl.js';

import { freshDb } from './setup.js';

describe('outbox concurrent', () => {
  test('dois publishers, um evento', async () => {
    const orm = await freshDb();
    const uow1 = new MikroOrmUnitOfWork(orm.em.fork());
    const uow2 = new MikroOrmUnitOfWork(orm.em.fork());
    const outbox = (em: any) => new OutboxRepositoryImpl(em);

    await uow1.run(async (em) => {
      const repo = outbox(em);
      const msg = new (OutboxMessage as any)(randomUUID(), 'agg', 'Test', { x: 1 }, new Date(), 0);
      await repo.save(msg);
    });

    let releaseFirst!: () => void;
    const firstHold = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = uow1.run(async (em) => {
      const found = await outbox(em).findDue(10);
      await firstHold;
      return found;
    });

    await new Promise((resolve) => setTimeout(resolve, 100));

    const second = await uow2.run(async (em) => outbox(em).findDue(10));
    releaseFirst();
    const a = await first;

    // SKIP LOCKED deve impedir que ambos peguem o mesmo evento
    expect(a.length + second.length).toBe(1);
    await orm.close(true);
  });
});
