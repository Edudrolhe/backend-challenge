import { EntityManager } from '@mikro-orm/postgresql';

import { Money } from '@shared/domain/value-objects/money.js';
import { WalletLedgerEntry } from '@domain/ledger/wallet-ledger-entry.entity.js';
import {
  type LedgerCursor,
  WalletLedgerRepository,
} from '@domain/ledger/wallet-ledger.repository.js';

import { LedgerEntryPersistenceEntity } from '../entities/ledger-entry.persistence-entity.js';
import { LedgerEntryMapper } from '../mappers/ledger-entry.mapper.js';

export class LedgerRepositoryImpl implements WalletLedgerRepository {
  constructor(private readonly em: EntityManager) {}

  async append(entry: WalletLedgerEntry): Promise<void> {
    this.em.persist(LedgerEntryMapper.toPersistence(entry));
    await this.em.flush();
  }

  async findByWallet(
    walletId: string,
    cursor: LedgerCursor | null,
    limit: number,
  ): Promise<WalletLedgerEntry[]> {
    const qb = this.em
      .createQueryBuilder(LedgerEntryPersistenceEntity, 'l')
      .where({ walletId })
      .orderBy({ createdAt: 'desc', id: 'desc' })
      .limit(limit);

    if (cursor) {
      qb.andWhere('(l.created_at, l.id) < (?, ?)', [cursor.createdAt, cursor.id]);
    }

    const rows = await qb.getResult();
    return rows.map(LedgerEntryMapper.toDomain);
  }

  async findByWalletAndTransaction(walletId: string, transactionId: string): Promise<WalletLedgerEntry | null> {
    const entity = await this.em.findOne(LedgerEntryPersistenceEntity, { walletId, transactionId });
    return entity ? LedgerEntryMapper.toDomain(entity) : null;
  }

  async sumByWallet(walletId: string): Promise<Money> {
    const row = await this.em.getConnection().execute<{ sum: string; currency: string }[]>(
      `SELECT
         COALESCE(SUM(CASE WHEN direction = 'CREDIT' THEN amount ELSE -amount END), 0) AS sum,
         MAX(currency) AS currency
       FROM wallet_ledger_entries
       WHERE wallet_id = ?`,
      [walletId],
    );

    const sum = row[0]?.sum ?? '0.00';
    const currency = row[0]?.currency ?? 'BRL';
    return Money.from({ amount: sum, currency });
  }
}
