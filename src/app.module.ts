import { Module } from '@nestjs/common';
import { MikroORM } from '@mikro-orm/postgresql';

import { CreateWalletUseCase } from './application/use-cases/create-wallet/create-wallet.use-case.js';
import { GetWalletLedgerUseCase } from './application/use-cases/get-wallet-ledger/get-wallet-ledger.use-case.js';
import { mikroOrmConfig } from './infra/database/mikro-orm.config.js';
import { LedgerRepositoryImpl } from './infra/database/repositories/ledger.repository.impl.js';
import { OutboxRepositoryImpl } from './infra/database/repositories/outbox.repository.impl.js';
import { WalletRepositoryImpl } from './infra/database/repositories/wallet.repository.impl.js';
import { MikroOrmUnitOfWork } from './infra/database/unit-of-work/mikro-orm-unit-of-work.js';
import { WalletsController } from './infra/http/controllers/wallets.controller.js';

@Module({
  controllers: [WalletsController],
  providers: [
    {
      provide: MikroORM,
      useFactory: async () => MikroORM.init(mikroOrmConfig),
    },
    {
      provide: MikroOrmUnitOfWork,
      inject: [MikroORM],
      useFactory: (orm: MikroORM) => new MikroOrmUnitOfWork(orm.em),
    },
    {
      provide: CreateWalletUseCase,
      inject: [MikroOrmUnitOfWork],
      useFactory: (uow: MikroOrmUnitOfWork) =>
        new CreateWalletUseCase(
          uow,
          (em) => new WalletRepositoryImpl(em as any),
          (em) => new LedgerRepositoryImpl(em as any),
          (em) => new OutboxRepositoryImpl(em as any),
        ),
    },
    {
      provide: GetWalletLedgerUseCase,
      inject: [MikroOrmUnitOfWork],
      useFactory: (uow: MikroOrmUnitOfWork) =>
        new GetWalletLedgerUseCase(
          uow,
          (em) => new WalletRepositoryImpl(em as any),
          (em) => new LedgerRepositoryImpl(em as any),
        ),
    },
  ],
})
export class AppModule {}
