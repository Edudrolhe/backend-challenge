import { Wallet, type WalletState } from '@domain/wallet/wallet.entity.js';

import { WalletPersistenceEntity } from '../entities/wallet.persistence-entity.js';
import { fromMoney, toMoney } from './money.transformer.js';

export class WalletMapper {
  static toDomain(e: WalletPersistenceEntity): Wallet {
    const state: WalletState = {
      id: e.id,
      playerId: e.playerId,
      currency: e.currency,
      balance: toMoney(e.balance, e.currency),
      version: e.version,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
    return Wallet.rehydrate(state);
  }

  static toPersistence(w: Wallet): WalletPersistenceEntity {
    const e = new WalletPersistenceEntity();
    e.id = w.id;
    e.playerId = w.playerId;
    e.currency = w.currency;
    e.balance = fromMoney(w.balance).amount;
    e.version = w.version;
    e.createdAt = w.createdAt;
    e.updatedAt = w.updatedAt;
    return e;
  }
}