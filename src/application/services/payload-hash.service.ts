import { createHash } from 'crypto';

export interface WagerPayloadForHash {
  providerId: string;
  externalTransactionId: string;
  playerId: string;
  walletId: string;
  roundId: string;
  gameId: string;
  kind: string;
  amount: string;
  currency: string;
  referenceExternalTransactionId?: string;
}


export class PayloadHashService {
  static compute(p: WagerPayloadForHash): string {
    const canonical = JSON.stringify({
      amount: p.amount,
      currency: p.currency,
      externalTransactionId: p.externalTransactionId,
      gameId: p.gameId,
      kind: p.kind,
      playerId: p.playerId,
      providerId: p.providerId,
      referenceExternalTransactionId: p.referenceExternalTransactionId ?? null,
      roundId: p.roundId,
      walletId: p.walletId,
    });
    return createHash('sha256').update(canonical).digest('hex');
  }
}