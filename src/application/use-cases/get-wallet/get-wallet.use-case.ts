import type { MoneyProps } from '@shared/domain/value-objects/money.js';
import { DomainError } from '@shared/domain/errors/domain-error.js';
import type { WalletRepository } from '@domain/wallet/wallet.repository.js';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';

export interface GetWalletOutput {
  id: string;
  playerId: string;
  balance: MoneyProps;
  version: number;
}

export class WalletNotFoundForGetError extends DomainError {
  readonly code = 'WALLET_NOT_FOUND';
  constructor() { super('Wallet not found'); }
}

export class GetWalletUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: unknown) => WalletRepository,
  ) {}

  async execute(walletId: string): Promise<GetWalletOutput> {
    return this.uow.run(async (em) => {
      const wallet = await this.wallets(em).findById(walletId);
      if (!wallet) throw new WalletNotFoundForGetError();
      return {
        id: wallet.id,
        playerId: wallet.playerId,
        balance: wallet.balance.toJSON(),
        version: wallet.version,
      };
    });
  }
}
