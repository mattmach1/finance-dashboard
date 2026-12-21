import { and, eq, gte, lt, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { accountsTable, categoriesTable, transactionsTable } from "../db/schema.js";
import { monthRange } from "../lib/dates.js";
import type { ListTransactionsQuery, CreateTransactionInput } from "../schemas/transactions.js";
import { getAccount } from "./accounts.service.js";
import { AppError, NotFoundError } from "../lib/errors.js";
import { id } from "zod/locales";

export async function listTransactions(userId: string, filters: ListTransactionsQuery) {
    const { start, end } = monthRange(filters.month);

    const transactions = await db.select({
        id: transactionsTable.id,
        date: transactionsTable.date,
        description: transactionsTable.description,
        amountCents: transactionsTable.amountCents,
        source: transactionsTable.source,
        accountId: transactionsTable.accountId,
        categoryName: categoriesTable.name,
        categoryId: transactionsTable.categoryId,
        accountName: accountsTable.name
    })
        .from(transactionsTable)
        .innerJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
        .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
        .where(and(eq(accountsTable.userId, userId),
            gte(transactionsTable.date, start),
            lt(transactionsTable.date, end),
            filters.accountId ? eq(transactionsTable.accountId, filters.accountId) : undefined))
        .orderBy(desc(transactionsTable.date), desc(transactionsTable.createdAt));

    return transactions;
}

export async function createTransaction(userId: string, input: CreateTransactionInput) {
    const account = await getAccount(userId, input.accountId);
    if (account.connectionId !== null) {
        throw new AppError(400, 'Transactions can only be added to manual accounts');
    }
    if (input.categoryId) {
        const [category] = await db
            .select({ id: categoriesTable.id })
            .from(categoriesTable)
            .where(and(eq(categoriesTable.id, input.categoryId),
                eq(categoriesTable.userId, userId)))
            .limit(1);

        if (!category) {
            throw new NotFoundError('Category not found');
        }
    }
    const [transaction] = await db
        .insert(transactionsTable)
        .values({
            ...input,
            categoryId: input.categoryId ?? null,
            source: 'manual',
        })
        .returning();

    return transaction;
}