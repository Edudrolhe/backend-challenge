import { DomainError } from './domain-error.js';
export class CurrencyMismatchError extends DomainError {
  readonly code = 'CURRENCY_MISMATCH';
  constructor(wallet: string, op: string) {
    super(`Wallet currency ${wallet} != operation currency ${op}`);
  }
}