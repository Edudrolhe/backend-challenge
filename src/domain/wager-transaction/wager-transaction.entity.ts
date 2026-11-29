import { Money } from '@shared/domain/value-objects/money';
import { FailureCode } from '@shared/domain/types/failure-code';
import { InvalidTransactionStateError } from '@shared/domain/errors/invalid-transaction-state.error';
import { WagerTransactionKind } from './wager-transaction.kind.js';
import { WagerTransactionStatus, isTerminal } from './wager-transaction.status.js';
import { LedgerDirection } from '@domain/ledger/ledger-direction';
import { WagerRules } from '@domain/rules/wager-rules';
import type { WagerTransactionLike } from './wager-transaction.types.js';

export interface CreateWagerTransactionProps {
  id: string;
  providerId: string;
  externalTransactionId: string;
  idempotencyKey: string;
  payloadHash: string;
  walletId: string;
  playerId: string;
  roundId: string;
  gameId: string;
  kind: WagerTransactionKind;
  money: Money;
  referenceExternalTransactionId?: string;
  createdAt: Date;
}

export interface WagerTransactionState extends CreateWagerTransactionProps {
  status: WagerTransactionStatus;
  referenceTransactionId?: string;
  failureCode?: FailureCode;
  processedAt?: Date;
}

export class WagerTransaction implements WagerTransactionLike {
  private constructor(
    public readonly id: string,
    public readonly providerId: string,
    public readonly externalTransactionId: string,
    public readonly idempotencyKey: string,
    public readonly payloadHash: string,
    public readonly walletId: string,
    public readonly playerId: string,
    public readonly roundId: string,
    public readonly gameId: string,
    public readonly kind: WagerTransactionKind,
    public readonly money: Money,
    public readonly referenceExternalTransactionId: string | undefined,
    public readonly createdAt: Date,
    private _status: WagerTransactionStatus,
    private _referenceTransactionId?: string,
    private _failureCode?: FailureCode,
    private _processedAt?: Date,
  ) {}

  static create(props: CreateWagerTransactionProps): WagerTransaction {
    if (WagerRules.isInternalKind(props.kind)) {
      throw new Error('OPENING is internal and cannot be submitted');
    }
    if (WagerRules.requiresReference(props.kind) && !props.referenceExternalTransactionId) {
      throw new Error(`${props.kind} requires referenceExternalTransactionId`);
    }
    return new WagerTransaction(
      props.id, props.providerId, props.externalTransactionId,
      props.idempotencyKey, props.payloadHash,
      props.walletId, props.playerId, props.roundId, props.gameId,
      props.kind, props.money, props.referenceExternalTransactionId,
      props.createdAt, WagerTransactionStatus.Pending,
    );
  }

  static rehydrate(s: WagerTransactionState): WagerTransaction {
    return new WagerTransaction(
      s.id, s.providerId, s.externalTransactionId, s.idempotencyKey, s.payloadHash,
      s.walletId, s.playerId, s.roundId, s.gameId, s.kind, s.money,
      s.referenceExternalTransactionId, s.createdAt,
      s.status, s.referenceTransactionId, s.failureCode, s.processedAt,
    );
  }

  get status() { return this._status; }
  get referenceTransactionId() { return this._referenceTransactionId; }
  get failureCode() { return this._failureCode; }
  get processedAt() { return this._processedAt; }

  markProcessed(referenceTransactionId: string | undefined, at: Date): void {
    this.assertNotTerminal(WagerTransactionStatus.Processed);
    this._status = WagerTransactionStatus.Processed;
    this._referenceTransactionId = referenceTransactionId;
    this._processedAt = at;
  }
  markPendingReference(): void {
    this.assertNotTerminal(WagerTransactionStatus.PendingReference);
    this._status = WagerTransactionStatus.PendingReference;
  }
  reject(code: FailureCode): void {
    this.assertNotTerminal(WagerTransactionStatus.Rejected);
    this._status = WagerTransactionStatus.Rejected;
    this._failureCode = code;
    this._processedAt = new Date();
  }
  fail(code: FailureCode): void {
    this.assertNotTerminal(WagerTransactionStatus.Failed);
    this._status = WagerTransactionStatus.Failed;
    this._failureCode = code;
    this._processedAt = new Date();
  }

  isTerminal(): boolean { return isTerminal(this._status); }
  affectsBalance(): boolean {
    return this.kind !== WagerTransactionKind.Loss &&
      this._status !== WagerTransactionStatus.Rejected;
  }
  requiresReference(): boolean { return WagerRules.requiresReference(this.kind); }
  matchesPayload(hash: string): boolean { return this.payloadHash === hash; }

  ledgerDirectionFor(reference?: WagerTransaction): LedgerDirection {
    const effect = WagerRules.balanceEffect(this, reference);
    if (!effect.direction) throw new Error('No ledger direction for this transaction');
    return effect.direction;
  }

  private assertNotTerminal(target: WagerTransactionStatus): void {
    if (this.isTerminal()) throw new InvalidTransactionStateError(this._status, target);
  }
}