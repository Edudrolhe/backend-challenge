import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { DomainExceptionFilter } from './infra/http/filters/domain-exception.filter.js';

async function startWalletEngine(): Promise<void> {
  const logger = new Logger('WalletEngine');
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new DomainExceptionFilter());

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);

  logger.log(`Wallet engine listening on port ${port}`);
}

startWalletEngine().catch((error: unknown) => {
  const logger = new Logger('WalletEngine');
  const message = error instanceof Error ? error.stack : String(error);

  logger.error(`Wallet engine failed to start: ${message}`);
  process.exit(1);
});
