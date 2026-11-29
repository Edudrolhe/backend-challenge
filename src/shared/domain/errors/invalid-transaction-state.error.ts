import { DomainError } from './domain-error.js';
export class InvalidTransactionStateError extends DomainError {
  readonly code = 'INVALID_STATE';
  constructor(from: string, to: string) {
    super(`Cannot transition from ${from} to ${to}`);
  }
}