import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { ProcessWagerTransactionUseCase } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case.js';
import { WagerTransactionRepository } from '@domain/wager-transaction/wager-transaction.repository.js';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';
import { UOW } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';
import { submitTransactionSchema } from '../dtos/submit-transaction.request.js';

@Controller()
export class WageringTransactionsController {
  constructor(
    private readonly process: ProcessWagerTransactionUseCase,
    @Inject(UOW) private readonly uow: UnitOfWork,
    @Inject('WagerTxRepoFactory') private readonly txs: (em: any) => WagerTransactionRepository,
  ) {}

  @Post('wagering/transactions')
  @HttpCode(200)
  async submit(
    @Headers('Idempotency-Key') idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException({
        code: 'MISSING_IDEMPOTENCY_KEY',
        message: 'Idempotency-Key header is required',
      });
    }
    const dto = submitTransactionSchema.parse(body);
    const out = await this.process.execute({
      providerId: dto.providerId,
      externalTransactionId: dto.externalTransactionId,
      idempotencyKey,
      playerId: dto.playerId,
      walletId: dto.walletId,
      roundId: dto.roundId,
      gameId: dto.gameId,
      kind: dto.kind as any,
      money: dto.money,
      referenceExternalTransactionId: dto.referenceExternalTransactionId,
    });
    return {
      transactionId: out.transactionId,
      status: out.status,
      balance: out.balance,
      idempotentReplay: out.idempotentReplay,
      ...(out.failureCode ? { failureCode: out.failureCode } : {}),
    };
  }

  @Get('wagering/transactions/:transactionId')
  async getById(@Param('transactionId') id: string) {
    const tx = await this.uow.run((em) => this.txs(em).findById(id));
    if (!tx) return null;
    return {
      transactionId: tx.id,
      providerId: tx.providerId,
      externalTransactionId: tx.externalTransactionId,
      status: tx.status,
      kind: tx.kind,
      money: tx.money.toJSON(),
      failureCode: tx.failureCode,
      processedAt: tx.processedAt?.toISOString(),
    };
  }

  @Get('providers/:providerId/wagering/transactions/:externalTransactionId')
  async getByExternal(
    @Param('providerId') providerId: string,
    @Param('externalTransactionId') ext: string,
  ) {
    const tx = await this.uow.run((em) => this.txs(em).findByExternal(providerId, ext));
    if (!tx) return null;
    return {
      transactionId: tx.id,
      status: tx.status,
      kind: tx.kind,
      money: tx.money.toJSON(),
    };
  }
}