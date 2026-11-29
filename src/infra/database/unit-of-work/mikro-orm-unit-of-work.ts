import { EntityManager } from '@mikro-orm/postgresql';

export const UOW = Symbol('UOW');

export interface UnitOfWork {
  run<T>(fn: (em: EntityManager) => Promise<T>): Promise<T>;
}

export class MikroOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly em: EntityManager) {}

  run<T>(fn: (em: EntityManager) => Promise<T>): Promise<T> {
    return this.em.fork().transactional((txEm) => fn(txEm));
  }
}