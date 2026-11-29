import { WalletLedgerEntry } from './wallet-ledger-entry.entity.js';
import { Money } from '@shared/domain/value-objects/money';

export interface LedgerCursor { createdAt: string; id: string; }

export interface WalletLedgerRepository {
  append(entry: WalletLedgerEntry): Promise<void>;
  findByWallet(walletId: string, cursor: LedgerCursor | null, limit: number): Promise<WalletLedgerEntry[]>;
  findByWalletAndTransaction(walletId: string, transactionId: string): Promise<WalletLedgerEntry | null>;
  sumByWallet(walletId: string): Promise<Money>;
}