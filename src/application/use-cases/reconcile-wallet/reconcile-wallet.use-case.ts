import { Money } from '@shared/domain/value-objects/money';
import type { MoneyProps } from '@shared/domain/value-objects/money';
import { WalletRepository } from '@domain/wallet/wallet.repository';
import { WalletLedgerRepository } from '@domain/ledger/wallet-ledger.repository';
import { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';

export interface ReconcileOutput {
  walletId: string;
  storedBalance: MoneyProps;
  calculatedBalance: MoneyProps;
  difference: MoneyProps;
  consistent: boolean;
  checkedEntries: number;
}

export class WalletNotFoundOnReconcileError extends Error {}

export class ReconcileWalletUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: any) => WalletRepository,
    private readonly ledger: (em: any) => WalletLedgerRepository,
  ) {}

  async execute(walletId: string): Promise<ReconcileOutput> {
    return this.uow.run(async (em) => {
      const wallets = this.wallets(em);
      const ledger = this.ledger(em);

      const wallet = await wallets.findById(walletId);
      if (!wallet) throw new WalletNotFoundOnReconcileError();

      const calculated = await ledger.sumByWallet(walletId);
      const entries = await ledger.findByWallet(walletId, null, 10000);
      const diff = wallet.balance.subtract(calculated);
      return {
        walletId,
        storedBalance: wallet.balance.toJSON(),
        calculatedBalance: calculated.toJSON(),
        difference: diff.toJSON(),
        consistent: diff.isZero(),
        checkedEntries: entries.length,
      };
    });
  }
}