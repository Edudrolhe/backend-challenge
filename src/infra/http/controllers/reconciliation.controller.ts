import { Controller, Param, Post } from '@nestjs/common';
import { ReconcileWalletUseCase } from '@app/use-cases/reconcile-wallet/reconcile-wallet.use-case';

@Controller('wallets')
export class ReconciliationController {
  constructor(private readonly reconcile: ReconcileWalletUseCase) {}

  @Post(':walletId/reconciliation')
  async reconcileWallet(@Param('walletId') walletId: string) {
    return this.reconcile.execute(walletId);
  }
}