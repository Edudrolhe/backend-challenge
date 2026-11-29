import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';

import { CreateWalletUseCase } from '@app/use-cases/create-wallet/create-wallet.use-case.js';
import { GetWalletUseCase } from '@app/use-cases/get-wallet/get-wallet.use-case.js';
import { GetWalletLedgerUseCase } from '@app/use-cases/get-wallet-ledger/get-wallet-ledger.use-case.js';
import { createWalletSchema } from '../dtos/create-wallet.request.js';

@Controller('wallets')
export class WalletsController {
  constructor(
    private readonly createWallet: CreateWalletUseCase,
    private readonly getWallet: GetWalletUseCase,
    private readonly getLedger: GetWalletLedgerUseCase,
  ) {}

  @Post()
  @HttpCode(201)
  async create(@Body() body: unknown) {
    const dto = createWalletSchema.parse(body);
    const out = await this.createWallet.execute({
      playerId: dto.playerId,
      initialBalance: dto.initialBalance,
    });

    return {
      id: out.id,
      playerId: out.playerId,
      balance: out.balance,
      version: out.version,
    };
  }

  @Get(':walletId')
  async getById(@Param('walletId') walletId: string) {
    return this.getWallet.execute(walletId);
  }

  @Get(':walletId/ledger')
  async ledger(
    @Param('walletId') walletId: string,
    @Query('cursor') cursor: string | undefined,
    @Query('limit') limit: string | undefined,
  ) {
    return this.getLedger.execute(walletId, cursor ?? null, limit ? Number(limit) : 50);
  }
}
