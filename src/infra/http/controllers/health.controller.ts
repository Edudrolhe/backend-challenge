import { Controller, Get, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';

import { HealthIndicator } from '@infra/observability/health.indicator.js';
import { MetricsService } from '@infra/observability/metrics.service.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(HealthIndicator) private readonly health: HealthIndicator,
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(@Res() res: Response) {
    const [db, sqs] = await Promise.all([this.health.checkDb(), this.health.checkSqs()]);
    const ok = db === 'ok' && sqs === 'ok';

    return res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'degraded',
      checks: { db, sqs },
    });
  }

  @Get('metrics')
  metricsSnapshot() {
    return this.metrics.snapshot();
  }
}
