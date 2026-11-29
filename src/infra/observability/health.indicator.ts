import { Injectable } from '@nestjs/common';
import { MikroORM } from '@mikro-orm/postgresql';
import { SQSClient, GetQueueAttributesCommand } from '@aws-sdk/client-sqs';
import { loadEnv } from '@shared/infra/config/env.schema';

@Injectable()
export class HealthIndicator {
  private readonly env = loadEnv();

  constructor(private readonly orm: MikroORM) {}

  async checkDb(): Promise<'ok' | 'fail'> {
    try {
      await this.orm.em.getConnection().execute('SELECT 1');
      return 'ok';
    } catch {
      return 'fail';
    }
  }

  async checkSqs(): Promise<'ok' | 'fail'> {
    if (!this.env.SQS_QUEUE_URL) return 'ok'; 
    try {
      const client = new SQSClient({
        region: this.env.AWS_REGION,
        endpoint: this.env.AWS_ENDPOINT,
        credentials: this.env.AWS_ACCESS_KEY_ID
          ? { accessKeyId: this.env.AWS_ACCESS_KEY_ID, secretAccessKey: this.env.AWS_SECRET_ACCESS_KEY! }
          : undefined,
      });
      await client.send(new GetQueueAttributesCommand({
        QueueUrl: this.env.SQS_QUEUE_URL,
        AttributeNames: ['ApproximateNumberOfMessages'],
      }));
      return 'ok';
    } catch {
      return 'fail';
    }
  }
}