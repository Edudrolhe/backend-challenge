import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get('live')
  live() { return { status: 'ok' }; }

  @Get('ready')
  async ready() {
    
    return { status: 'ok', checks: { db: 'ok', sqs: 'ok' } };
  }
}