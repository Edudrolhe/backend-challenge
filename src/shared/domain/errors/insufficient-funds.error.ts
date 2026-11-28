import { DomainError } from './domain-error';
export class InsufficientFundsError extends DomainError {
  readonly code = 'INSUFFICIENT_FUNDS';
  constructor() { super('Insufficient funds'); }
}