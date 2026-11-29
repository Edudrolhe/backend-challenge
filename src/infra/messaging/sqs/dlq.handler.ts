import { SqsClient } from './sqs.client.js';

export class DlqHandler {
  constructor(private readonly sqs: SqsClient, private readonly dlqUrl: string) {}

  async send(original: { body: string; id: string; attempts: number }): Promise<void> {
    await this.sqs.send(
      this.dlqUrl,
      JSON.stringify({ originalBody: original.body, originalId: original.id, attempts: original.attempts, reason: 'exceeded_retries' }),
      'dlq',
      `${original.id}-dlq`,
    );
  }
}