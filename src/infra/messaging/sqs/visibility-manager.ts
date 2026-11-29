
export class VisibilityManager {
  private stopping = false;
  private inflight: { receipt: string; queueUrl: string }[] = [];

  isStopping(): boolean { return this.stopping; }

  track(receipt: string, queueUrl: string): void {
    this.inflight.push({ receipt, queueUrl });
  }

  untrack(receipt: string): void {
    this.inflight = this.inflight.filter((x) => x.receipt !== receipt);
  }

  async stop(sqs: { nack: (q: string, r: string, s: number) => Promise<void> }): Promise<void> {
    this.stopping = true;
    await Promise.all(this.inflight.map((x) => sqs.nack(x.queueUrl, x.receipt, 0)));
    this.inflight = [];
  }
}