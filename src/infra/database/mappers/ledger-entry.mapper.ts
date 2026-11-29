import { WalletLedgerEntry } from '@domain/ledger/wallet-ledger-entry.entity.js';
import { LedgerDirection } from '@domain/ledger/ledger-direction.js';
import { LedgerEntryPersistenceEntity } from '../entities/ledger-entry.persistence-entity.js';
import { fromMoney, toMoney } from './money.transformer.js';

export class LedgerEntryMapper {
  static toDomain(e: LedgerEntryPersistenceEntity): WalletLedgerEntry {
    return WalletLedgerEntry.rehydrate({
      id: e.id,
      walletId: e.walletId,
      transactionId: e.transactionId,
      direction: e.direction as LedgerDirection,
      money: toMoney(e.amount, e.currency),
      balanceBefore: toMoney(e.balanceBefore, e.currency),
      balanceAfter: toMoney(e.balanceAfter, e.currency),
      createdAt: e.createdAt,
    });
  }

  static toPersistence(entry: WalletLedgerEntry): LedgerEntryPersistenceEntity {
    const e = new LedgerEntryPersistenceEntity();
    e.id = entry.id;
    e.walletId = entry.walletId;
    e.transactionId = entry.transactionId;
    e.direction = entry.direction;
    e.amount = fromMoney(entry.money).amount;
    e.currency = entry.money.currency;
    e.balanceBefore = fromMoney(entry.balanceBefore).amount;
    e.balanceAfter = fromMoney(entry.balanceAfter).amount;
    e.createdAt = entry.createdAt;
    return e;
  }
}