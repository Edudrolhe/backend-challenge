export interface ReceiveInboxProps {
  messageId: string;
  consumerName: string;
  payloadHash: string;
  receivedAt: Date;
}
export interface InboxMessageState extends ReceiveInboxProps { processedAt?: Date; }

export class InboxMessage {
  private constructor(
    public readonly messageId: string,
    public readonly consumerName: string,
    public readonly payloadHash: string,
    public readonly receivedAt: Date,
    private _processedAt?: Date,
  ) {}

  static receive(p: ReceiveInboxProps): InboxMessage {
    return new InboxMessage(p.messageId, p.consumerName, p.payloadHash, p.receivedAt);
  }
  static rehydrate(s: InboxMessageState): InboxMessage {
    return new InboxMessage(s.messageId, s.consumerName, s.payloadHash, s.receivedAt, s.processedAt);
  }
  get processedAt() { return this._processedAt; }
  isProcessed(): boolean { return !!this._processedAt; }
  markProcessed(at: Date): void { this._processedAt = at; }
}