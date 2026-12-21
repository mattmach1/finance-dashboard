import { z } from 'zod';

export const listTransactionsQuerySchema = z.object({
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'),
    accountId: z.uuid().optional(),
});

export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export const createTransactionSchema = z.object({
    accountId: z.uuid(),
    categoryId: z.uuid().optional(),
    amountCents: z.int().refine((value) => value !== 0, 'Amount cannot be zero'),
    date: z.iso.date(),
    description: z.string().trim().min(1).max(255),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = createTransactionSchema
    .omit({ accountId: true })
    .partial()
    .extend({ categoryId: z.uuid().nullable().optional() })
    .refine((transaction) => Object.keys(transaction).length > 0, 'At least one field must be provided');

export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;