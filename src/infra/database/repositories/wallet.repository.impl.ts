import { EntityManager, LockMode } from '@mikro-orm/postgresql';

import { Wallet } from '@domain/wallet/wallet.entity.js';
import { WalletRepository } from '@domain/wallet/wallet.repository.js';

import { WalletPersistenceEntity } from '../entities/wallet.persistence-entity.js';
import { WalletMapper } from '../mappers/wallet.mapper.js';

export class WalletRepositoryImpl implements WalletRepository {
  constructor(private readonly em: EntityManager) {}

  async findById(id: string): Promise<Wallet | null> {
    const entity = await this.em.findOne(WalletPersistenceEntity, { id });
    return entity ? WalletMapper.toDomain(entity) : null;
  }

  async findByIdForUpdate(id: string): Promise<Wallet | null> {
    const entity = await this.em.findOne(
      WalletPersistenceEntity,
      { id },
      { lockMode: LockMode.PESSIMISTIC_WRITE },
    );
    return entity ? WalletMapper.toDomain(entity) : null;
  }

  async findByPlayerAndCurrency(playerId: string, currency: string): Promise<Wallet | null> {
    const entity = await this.em.findOne(WalletPersistenceEntity, { playerId, currency });
    return entity ? WalletMapper.toDomain(entity) : null;
  }

  async create(wallet: Wallet): Promise<void> {
    const entity = WalletMapper.toPersistence(wallet);
    this.em.persist(entity);
    await this.em.flush();
  }

  async save(wallet: Wallet): Promise<void> {
    const entity = WalletMapper.toPersistence(wallet);
    await this.em.nativeUpdate(WalletPersistenceEntity, { id: wallet.id }, {
      balance: entity.balance,
      version: entity.version,
      updatedAt: entity.updatedAt,
    });
  }
}
