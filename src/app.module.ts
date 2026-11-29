import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { MikroORM, EntityManager } from '@mikro-orm/postgresql';
import { mikroOrmConfig } from '@infra/database/mikro-orm.config';

import { MikroOrmUnitOfWork, UOW } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work';
import { WalletRepositoryImpl } from '@infra/database/repositories/wallet.repository.impl';
import { WagerTransactionRepositoryImpl } from '@infra/database/repositories/wager-transaction.repository.impl';
import { LedgerRepositoryImpl } from '@infra/database/repositories/ledger.repository.impl';
import { InboxRepositoryImpl } from '@infra/database/repositories/inbox.repository.impl';
import { OutboxRepositoryImpl } from '@infra/database/repositories/outbox.repository.impl';

import { CreateWalletUseCase } from '@app/use-cases/create-wallet/create-wallet.use-case';
import { ProcessWagerTransactionUseCase } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case';
import { ReprocessPendingReferenceUseCase } from '@app/use-cases/reprocess-pending-reference/reprocess-pending-reference.use-case';
import { ReconcileWalletUseCase } from '@app/use-cases/reconcile-wallet/reconcile-wallet.use-case';
import { GetWalletUseCase } from '@app/use-cases/get-wallet/get-wallet.use-case';
import { GetWalletLedgerUseCase } from '@app/use-cases/get-wallet-ledger/get-wallet-ledger.use-case';

import { HealthController } from '@infra/http/controllers/health.controller';
import { WalletsController } from '@infra/http/controllers/wallets.controller';
import { WageringTransactionsController } from '@infra/http/controllers/wagering-transactions.controller';
import { ReconciliationController } from '@infra/http/controllers/reconciliation.controller';

import { DomainExceptionFilter } from '@infra/http/filters/domain-exception.filter';
import { AuthGuard } from '@infra/http/guards/auth.guard';
import { HealthIndicator } from '@infra/observability/health.indicator';
import { MetricsService } from '@infra/observability/metrics.service';

import { WagerTransactionConsumer } from '@infra/messaging/sqs/wager-transaction.consumer';
import { OutboxPublisherService } from '@infra/messaging/outbox/outbox-publisher.service';
import { loadEnv } from '@shared/infra/config/env.schema';

const env = loadEnv();
Object.assign(process.env, env);

@Module({
  controllers: [
    HealthController,
    WalletsController,
    WageringTransactionsController,
    ReconciliationController,
  ],
  providers: [
    
    {
      provide: MikroORM,
      useFactory: async () => MikroORM.init(mikroOrmConfig),
    },
    {
      provide: EntityManager,
      useFactory: (orm: MikroORM) => orm.em.fork(),
      inject: [MikroORM],
    },
    {
      provide: MikroOrmUnitOfWork,
      useFactory: (em: EntityManager) => new MikroOrmUnitOfWork(em),
      inject: [EntityManager],
    },
    {
      provide: UOW,
      useExisting: MikroOrmUnitOfWork,
    },

    
    { provide: 'WalletRepoFactory', useFactory: () => (em: EntityManager) => new WalletRepositoryImpl(em) },
    { provide: 'WagerTxRepoFactory', useFactory: () => (em: EntityManager) => new WagerTransactionRepositoryImpl(em) },
    { provide: 'LedgerRepoFactory', useFactory: () => (em: EntityManager) => new LedgerRepositoryImpl(em) },
    { provide: 'InboxRepoFactory', useFactory: () => (em: EntityManager) => new InboxRepositoryImpl(em) },
    { provide: 'OutboxRepoFactory', useFactory: () => (em: EntityManager) => new OutboxRepositoryImpl(em) },

    // Use cases
    {
      provide: CreateWalletUseCase,
      useFactory: (uow: UnitOfWork, w: any, l: any, o: any, t: any) => new CreateWalletUseCase(uow, w, l, o, t),
      inject: [MikroOrmUnitOfWork, 'WalletRepoFactory', 'LedgerRepoFactory', 'OutboxRepoFactory', 'WagerTxRepoFactory'],
    },
    {
      provide: ProcessWagerTransactionUseCase,
      useFactory: (uow: UnitOfWork, w: any, t: any, l: any, o: any) =>
        new ProcessWagerTransactionUseCase(uow, w, t, l, o),
      inject: [MikroOrmUnitOfWork, 'WalletRepoFactory', 'WagerTxRepoFactory', 'LedgerRepoFactory', 'OutboxRepoFactory'],
    },
    {
      provide: ReprocessPendingReferenceUseCase,
      useFactory: (uow: UnitOfWork, t: any, o: any, p: ProcessWagerTransactionUseCase) =>
        new ReprocessPendingReferenceUseCase(uow, t, o, p, {
          maxAttempts: Number(process.env.PENDING_REFERENCE_MAX_ATTEMPTS ?? 10),
          ttlHours: Number(process.env.PENDING_REFERENCE_TTL_HOURS ?? 24),
        }),
      inject: [MikroOrmUnitOfWork, 'WagerTxRepoFactory', 'OutboxRepoFactory', ProcessWagerTransactionUseCase],
    },
    {
      provide: ReconcileWalletUseCase,
      useFactory: (uow: UnitOfWork, w: any, l: any, m: MetricsService) => new ReconcileWalletUseCase(uow, w, l, m),
      inject: [MikroOrmUnitOfWork, 'WalletRepoFactory', 'LedgerRepoFactory', MetricsService],
    },
    {
      provide: GetWalletUseCase,
      useFactory: (uow: UnitOfWork, w: any) => new GetWalletUseCase(uow, w),
      inject: [MikroOrmUnitOfWork, 'WalletRepoFactory'],
    },
    {
      provide: GetWalletLedgerUseCase,
      useFactory: (uow: UnitOfWork, w: any, l: any) => new GetWalletLedgerUseCase(uow, w, l),
      inject: [MikroOrmUnitOfWork, 'WalletRepoFactory', 'LedgerRepoFactory'],
    },

    MetricsService,
    {
      provide: HealthIndicator,
      useFactory: (orm: MikroORM) => new HealthIndicator(orm),
      inject: [MikroORM],
    },

    { provide: APP_FILTER, useClass: DomainExceptionFilter },
    { provide: APP_GUARD, useClass: AuthGuard },

    {
      provide: OutboxPublisherService,
      useFactory: (uow: UnitOfWork, o: any) => new OutboxPublisherService(uow, o),
      inject: [UOW, 'OutboxRepoFactory'],
    },

    WagerTransactionConsumer,
  ],
})
export class AppModule {}
