import { z } from 'zod';

export const listTransactionsQuerySchema = z.object({
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'),
    accountId: z.uuid().optional(),
});

export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;