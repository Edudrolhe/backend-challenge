import { z } from 'zod';

export const createWalletSchema = z.object({
  playerId: z.string().uuid(),
  initialBalance: z.object({
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'amount must be decimal with up to 2 places'),
    currency: z.string().regex(/^[A-Z]{3}$/, 'ISO-4217 currency'),
  }),
});

export type CreateWalletRequest = z.infer<typeof createWalletSchema>;