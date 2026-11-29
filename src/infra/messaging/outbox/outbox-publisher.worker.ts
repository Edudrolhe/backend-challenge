
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../../app.module.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  process.on('SIGTERM', async () => {
    await app.close();
    process.exit(0);
  });
  console.log('🛠  Outbox publisher worker started');
}
bootstrap();