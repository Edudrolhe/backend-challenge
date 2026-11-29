import { Logger } from '@nestjs/common';

import { Money } from '@shared/domain/value-objects/money';
import type { MoneyProps } from '@shared/domain/value-objects/money';
import { DomainError } from '@shared/domain/errors/domain-error.js';
import { WalletRepository } from '@domain/wallet/wallet.repository';
import { WalletLedgerRepository } from '@domain/ledger/wallet-ledger.repository';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { MetricsService } from '@infra/observability/metrics.service.js';

export interface ReconcileOutput {
  walletId: string;
  storedBalance: MoneyProps;
  calculatedBalance: MoneyProps;
  difference: MoneyProps;
  consistent: boolean;
  checkedEntries: number;
}

export class WalletNotFoundOnReconcileError extends DomainError {
  readonly code = 'WALLET_NOT_FOUND';
  constructor() { super('Wallet not found'); }
}

export class ReconcileWalletUseCase {
  private readonly logger = new Logger(ReconcileWalletUseCase.name);

  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: any) => WalletRepository,
    private readonly ledger: (em: any) => WalletLedgerRepository,
    private readonly metrics?: MetricsService,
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
      const consistent = diff.isZero();

      if (!consistent) {
        this.logger.warn(
          `Wallet reconciliation divergence: walletId=${walletId} stored=${wallet.balance.toJSON().amount} calculated=${calculated.toJSON().amount} difference=${diff.toJSON().amount}`,
        );
        this.metrics?.inc('wallet_reconciliation_divergence', { walletId });
      }

      return {
        walletId,
        storedBalance: wallet.balance.toJSON(),
        calculatedBalance: calculated.toJSON(),
        difference: diff.toJSON(),
        consistent,
        checkedEntries: entries.length,
      };
    });
  }
}