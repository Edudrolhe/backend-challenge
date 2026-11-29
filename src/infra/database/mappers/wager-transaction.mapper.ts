import {
  WagerTransaction,
  type WagerTransactionState,
} from '@domain/wager-transaction/wager-transaction.entity.js';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind.js';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status.js';
import { FailureCode } from '@shared/domain/types/failure-code';
import { WagerTransactionPersistenceEntity } from '../entities/wager-transaction.persistence-entity.js';
import { fromMoney, toMoney } from './money.transformer.js';

export class WagerTransactionMapper {
  static toDomain(e: WagerTransactionPersistenceEntity): WagerTransaction {
    const state: WagerTransactionState = {
      id: e.id,
      providerId: e.providerId,
      externalTransactionId: e.externalTransactionId,
      idempotencyKey: e.idempotencyKey,
      payloadHash: e.payloadHash,
      walletId: e.walletId,
      playerId: e.playerId,
      roundId: e.roundId,
      gameId: e.gameId,
      kind: e.kind as WagerTransactionKind,
      money: toMoney(e.amount, e.currency),
      referenceExternalTransactionId: e.referenceExternalTransactionId,
      createdAt: e.createdAt,
      status: e.status as WagerTransactionStatus,
      referenceTransactionId: e.referenceTransactionId,
      failureCode: e.failureCode as FailureCode | undefined,
      processedAt: e.processedAt,
    };
    return WagerTransaction.rehydrate(state);
  }

  static toPersistence(t: WagerTransaction): WagerTransactionPersistenceEntity {
    const e = new WagerTransactionPersistenceEntity();
    e.id = t.id;
    e.providerId = t.providerId;
    e.externalTransactionId = t.externalTransactionId;
    e.idempotencyKey = t.idempotencyKey;
    e.payloadHash = t.payloadHash;
    e.walletId = t.walletId;
    e.playerId = t.playerId;
    e.roundId = t.roundId;
    e.gameId = t.gameId;
    e.kind = t.kind;
    e.amount = fromMoney(t.money).amount;
    e.currency = t.money.currency;
    e.referenceExternalTransactionId = t.referenceExternalTransactionId;
    e.referenceTransactionId = t.referenceTransactionId;
    e.status = t.status;
    e.failureCode = t.failureCode;
    e.createdAt = t.createdAt;
    e.processedAt = t.processedAt;
    return e;
  }
}