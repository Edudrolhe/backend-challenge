import type { MoneyProps } from '@shared/domain/value-objects/money.js';
import type {
  LedgerCursor,
  WalletLedgerRepository,
} from '@domain/ledger/wallet-ledger.repository.js';
import type { WalletRepository } from '@domain/wallet/wallet.repository.js';
import type { UnitOfWork } from '@infra/database/unit-of-work/mikro-orm-unit-of-work.js';

export interface LedgerEntryOutput {
  id: string;
  transactionId: string;
  direction: string;
  money: MoneyProps;
  balanceBefore: MoneyProps;
  balanceAfter: MoneyProps;
  createdAt: string;
}

export interface GetWalletLedgerOutput {
  entries: LedgerEntryOutput[];
  nextCursor?: string;
}

const encodeCursor = (cursor: LedgerCursor): string =>
  Buffer.from(`${cursor.createdAt}|${cursor.id}`).toString('base64url');

const decodeCursor = (raw: string): LedgerCursor => {
  const [createdAt, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
  return { createdAt: createdAt!, id: id! };
};

export class GetWalletLedgerUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly wallets: (em: unknown) => WalletRepository,
    private readonly ledger: (em: unknown) => WalletLedgerRepository,
  ) {}

  async execute(
    walletId: string,
    cursor: string | null,
    limit: number,
  ): Promise<GetWalletLedgerOutput> {
    const parsedCursor = cursor ? decodeCursor(cursor) : null;

    return this.uow.run(async (em) => {
      const wallets = this.wallets(em);
      const ledger = this.ledger(em);
      const wallet = await wallets.findById(walletId);
      if (!wallet) throw new Error('Wallet not found');

      const entries = await ledger.findByWallet(walletId, parsedCursor, Math.min(limit, 200));
      const last = entries[entries.length - 1];

      return {
        entries: entries.map((entry) => ({
          id: entry.id,
          transactionId: entry.transactionId,
          direction: entry.direction,
          money: entry.money.toJSON(),
          balanceBefore: entry.balanceBefore.toJSON(),
          balanceAfter: entry.balanceAfter.toJSON(),
          createdAt: entry.createdAt.toISOString(),
        })),
        nextCursor: last
          ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
          : undefined,
      };
    });
  }
}
