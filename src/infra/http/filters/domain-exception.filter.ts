import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';

import { DomainError } from '@shared/domain/errors/domain-error.js';
import { FailureCode } from '@shared/domain/types/failure-code.js';
import { IdempotencyConflictError } from '@app/use-cases/process-wager-transaction/process-wager-transaction.use-case.js';
import { WalletAlreadyExistsError } from '@app/use-cases/create-wallet/create-wallet.use-case.js';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ZodError) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        code: 'INVALID_REQUEST',
        message: 'Invalid request payload',
        details: exception.flatten().fieldErrors,
      });
    }

    if (exception instanceof IdempotencyConflictError) {
      return res.status(HttpStatus.CONFLICT).json({
        code: FailureCode.PAYLOAD_CONFLICT,
        message: exception.message,
      });
    }

    if (exception instanceof WalletAlreadyExistsError) {
      return res.status(HttpStatus.CONFLICT).json({
        code: 'WALLET_EXISTS',
        message: exception.message,
      });
    }

    if (exception instanceof DomainError) {
      const status = this.mapDomainStatus(exception);
      return res.status(status).json({
        code: exception.code,
        message: exception.message,
      });
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      return res.status(status).json(
        typeof body === 'string' ? { code: 'HTTP_ERROR', message: body } : body,
      );
    }

    this.logger.error(
      `Unhandled exception: ${(exception as Error)?.message ?? 'unknown'}`,
      (exception as Error)?.stack,
    );
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
  }

  private mapDomainStatus(err: DomainError): number {
    switch (err.code) {
      case FailureCode.INSUFFICIENT_FUNDS:
      case FailureCode.NEGATIVE_BALANCE_ON_REVERSAL:
      case FailureCode.REFERENCE_MISMATCH:
      case FailureCode.REFERENCE_ALREADY_REVERSED:
      case FailureCode.REFERENCE_NOT_FOUND:
      case FailureCode.CURRENCY_MISMATCH:
      case FailureCode.PENDING_REFERENCE_EXPIRED:
        return HttpStatus.UNPROCESSABLE_ENTITY;
      case FailureCode.PAYLOAD_CONFLICT:
        return HttpStatus.CONFLICT;
      case FailureCode.WALLET_NOT_FOUND:
        return HttpStatus.NOT_FOUND;
      case FailureCode.INVALID_STATE:
      case 'INVALID_MONEY' as any:
        return HttpStatus.BAD_REQUEST;
      default:
        return HttpStatus.BAD_REQUEST;
    }
  }
}
