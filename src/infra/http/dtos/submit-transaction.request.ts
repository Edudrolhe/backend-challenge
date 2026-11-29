import { z } from 'zod';

const kindEnum = z.enum(['BET', 'WIN', 'LOSS', 'REFUND', 'ROLLBACK']);

export const submitTransactionSchema = z.object({
  providerId: z.string().min(1),
  externalTransactionId: z.string().min(1),
  playerId: z.string().uuid(),
  walletId: z.string().uuid(),
  roundId: z.string().min(1),
  gameId: z.string().min(1),
  kind: kindEnum,
  money: z.object({
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
    currency: z.string().regex(/^[A-Z]{3}$/),
  }),
  referenceExternalTransactionId: z.string().min(1).optional(),
}).refine(
  (d) => !['REFUND', 'ROLLBACK'].includes(d.kind) || !!d.referenceExternalTransactionId,
  { message: 'REFUND and ROLLBACK require referenceExternalTransactionId', path: ['referenceExternalTransactionId'] },
);

export type SubmitTransactionRequest = z.infer<typeof submitTransactionSchema>;