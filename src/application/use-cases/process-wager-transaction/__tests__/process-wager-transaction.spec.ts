import { describe, expect, test, beforeEach } from 'bun:test';
import { randomUUID } from 'node:crypto';

import { FailureCode } from '@shared/domain/types/failure-code';
import { Money } from '@shared/domain/value-objects/money';
import { Wallet } from '@domain/wallet/wallet.entity';
import { WagerTransaction } from '@domain/wager-transaction/wager-transaction.entity';
import { WagerTransactionKind } from '@domain/wager-transaction/wager-transaction.kind';
import { WagerTransactionStatus } from '@domain/wager-transaction/wager-transaction.status';
import { WalletLedgerEntry } from '@domain/ledger/wallet-ledger-entry.entity';
import { OutboxMessage } from '@domain/outbox/outbox-message.entity';

import {
  IdempotencyConflictError,
  ProcessWagerTransactionUseCase,
} from '../process-wager-transaction.use-case.js';

class FakeUow {
  run<T>(fn: any): Promise<T> {
    return fn({});
  }
}

class FakeWalletRepo {
  map = new Map<string, Wallet>();
  async findById(id: string) { return this.map.get(id) ?? null; }
  async findByIdForUpdate(id: string) { return this.map.get(id) ?? null; }
  async findByPlayerAndCurrency() { return null; }
  async create(w: Wallet) { this.map.set(w.id, w); }
  async save(w: Wallet) { this.map.set(w.id, w); }
}

class FakeTxRepo {
  byKey = new Map<string, WagerTransaction>();
  byExternal = new Map<string, WagerTransaction>();
  async findByIdempotencyKey(k: string) { return this.byKey.get(k) ?? null; }
  async findById(id: string) {
    for (const t of this.byKey.values()) if (t.id === id) return t;
    return null;
  }
  async findByExternal(p: string, e: string) { return this.byExternal.get(`${p}:${e}`) ?? null; }
  async findProcessedByReference(referenceTransactionId: string, kind: WagerTransactionKind) {
    for (const t of this.byKey.values()) {
      if (t.referenceTransactionId === referenceTransactionId && t.kind === kind && t.status === 'PROCESSED') return t;
    }
    return null;
  }
  async findPendingReference() { return []; }
  async create(t: WagerTransaction) {
    this.byKey.set(t.idempotencyKey, t);
    this.byExternal.set(`${t.providerId}:${t.externalTransactionId}`, t);
  }
  async update(t: WagerTransaction) { await this.create(t); }
}

class FakeLedgerRepo {
  entries: WalletLedgerEntry[] = [];
  async append(e: WalletLedgerEntry) { this.entries.push(e); }
  async findByWallet() { return this.entries; }
  async findByWalletAndTransaction(walletId: string, transactionId: string) {
    return this.entries.find((e) => e.walletId === walletId && e.transactionId === transactionId) ?? null;
  }
  async sumByWallet() { return Money.zero('BRL'); }
}

class FakeOutboxRepo {
  events: OutboxMessage[] = [];
  async save(e: OutboxMessage) { this.events.push(e); }
  async findDue() { return []; }
  async update() {}
}

const brl = (a: string) => Money.from({ amount: a, currency: 'BRL' });

describe('ProcessWagerTransactionUseCase', () => {
  let wallets: FakeWalletRepo;
  let txs: FakeTxRepo;
  let ledger: FakeLedgerRepo;
  let outbox: FakeOutboxRepo;
  let uc: ProcessWagerTransactionUseCase;
  let walletId: string;

  beforeEach(() => {
    const uow = new FakeUow();
    wallets = new FakeWalletRepo();
    txs = new FakeTxRepo();
    ledger = new FakeLedgerRepo();
    outbox = new FakeOutboxRepo();
    uc = new ProcessWagerTransactionUseCase(
      uow as any,
      () => wallets as any,
      () => txs as any,
      () => ledger as any,
      () => outbox as any,
    );
    walletId = randomUUID();
    const wallet = Wallet.open({ id: walletId, playerId: 'p1', initialBalance: brl('100.00') });
    wallets.map.set(walletId, wallet);
  });

  const baseInput = (over: Record<string, unknown> = {}) => ({
    providerId: 'provider-a',
    externalTransactionId: randomUUID(),
    idempotencyKey: randomUUID(),
    playerId: 'p1',
    walletId,
    roundId: 'r1',
    gameId: 'g1',
    kind: WagerTransactionKind.Bet,
    money: { amount: '10.00', currency: 'BRL' },
    ...over,
  });

  test('BET debita e gera 1 lançamento no ledger', async () => {
    const out = await uc.execute(baseInput() as any);
    expect(out.status).toBe(WagerTransactionStatus.Processed);
    expect(out.balance.amount).toBe('90.00');
    expect(ledger.entries).toHaveLength(1);
  });

  test('BET sem saldo rejeita com INSUFFICIENT_FUNDS', async () => {
    const out = await uc.execute(baseInput({ money: { amount: '200.00', currency: 'BRL' } }) as any);
    expect(out.status).toBe(WagerTransactionStatus.Rejected);
    expect(out.failureCode).toBe(FailureCode.INSUFFICIENT_FUNDS);
    expect(ledger.entries).toHaveLength(0);
  });

  test('replay idempotente retorna mesma resposta', async () => {
    const input = baseInput();
    const a = await uc.execute(input as any);
    const b = await uc.execute(input as any);
    expect(b.idempotentReplay).toBe(true);
    expect(b.transactionId).toBe(a.transactionId);
    expect(ledger.entries).toHaveLength(1);
  });

  test('mesma key com payload diferente → IdempotencyConflictError', async () => {
    const input = baseInput();
    await uc.execute(input as any);
    await expect(uc.execute({ ...input, money: { amount: '5.00', currency: 'BRL' } } as any))
      .rejects.toThrow(IdempotencyConflictError);
  });

  test('REFUND sem referência fica PENDING_REFERENCE', async () => {
    const out = await uc.execute(baseInput({
      kind: WagerTransactionKind.Refund,
      referenceExternalTransactionId: 'missing',
    }) as any);
    expect(out.status).toBe(WagerTransactionStatus.PendingReference);
  });

  test('LOSS não afeta saldo nem gera ledger', async () => {
    const out = await uc.execute(baseInput({ kind: WagerTransactionKind.Loss }) as any);
    expect(out.status).toBe(WagerTransactionStatus.Processed);
    expect(out.balance.amount).toBe('100.00');
    expect(ledger.entries).toHaveLength(0);
  });

  test('LOSS não exige referência', async () => {
    const out = await uc.execute(baseInput({ kind: WagerTransactionKind.Loss }) as any);
    expect(out.status).toBe(WagerTransactionStatus.Processed);
  });
});
