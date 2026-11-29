import {
  SQSClient, SendMessageCommand, ReceiveMessageCommand, DeleteMessageCommand,
  ChangeMessageVisibilityCommand,
} from '@aws-sdk/client-sqs';

export class SqsClient {
  private readonly client: SQSClient;

  constructor(cfg: {
    region: string;
    endpoint?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  }) {
    this.client = new SQSClient({
      region: cfg.region,
      endpoint: cfg.endpoint,
      credentials: cfg.accessKeyId
        ? { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey! }
        : undefined,
    });
  }

  async send(queueUrl: string, body: string, groupId: string, dedupId?: string): Promise<void> {
    await this.client.send(new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: body,
      MessageGroupId: groupId,
      MessageDeduplicationId: dedupId,
    }));
  }

  async receive(queueUrl: string, max = 10, wait = 20): Promise<{ id: string; body: string; receipt: string }[]> {
    const r = await this.client.send(new ReceiveMessageCommand({
      QueueUrl: queueUrl,
      MaxNumberOfMessages: max,
      WaitTimeSeconds: wait,
      VisibilityTimeout: 60,
    }));
    return (r.Messages ?? []).map((m) => ({
      id: m.MessageId!,
      body: m.Body!,
      receipt: m.ReceiptHandle!,
    }));
  }

  async ack(queueUrl: string, receipt: string): Promise<void> {
    await this.client.send(new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: receipt }));
  }

  async nack(queueUrl: string, receipt: string, seconds: number): Promise<void> {
    await this.client.send(new ChangeMessageVisibilityCommand({
      QueueUrl: queueUrl,
      ReceiptHandle: receipt,
      VisibilityTimeout: seconds,
    }));
  }
}