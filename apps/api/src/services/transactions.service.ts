import { and, eq, gte, lt, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { accountsTable, categoriesTable, transactionsTable } from "../db/schema.js";
import { monthRange } from "../lib/dates.js";
import type { ListTransactionsQuery, CreateTransactionInput, UpdateTransactionInput } from "../schemas/transactions.js";
import { getAccount } from "./accounts.service.js";
import { AppError, NotFoundError } from "../lib/errors.js";
import type { string } from "zod";

async function getOwnedTransaction (userId: string, transactionId: string) {
    const [existing] = await db
        .select({ id: transactionsTable.id, source: transactionsTable.source })
        .from(transactionsTable)
        .innerJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
        .where(and(eq(transactionsTable.id, transactionId), eq(accountsTable.userId, userId)))
        .limit(1);

    if (!existing) {
        throw new NotFoundError('Transaction not found');
    }
    return existing;
}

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

export async function updateTransaction(userId: string, transactionId: string, input: UpdateTransactionInput) {
    const existing = await getOwnedTransaction (userId, transactionId);

    if (existing.source === 'imported') {
        const otherFields = Object.keys(input).filter((key) => key !== 'categoryId');
        if (otherFields.length > 0) {
            throw new AppError(400, 'Only the category can be changed on imported transactions');
        }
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

    const [updated] = await db
        .update(transactionsTable)
        .set(input)
        .where(eq(transactionsTable.id, transactionId))
        .returning();

    return updated;
}

export async function deleteTransaction(userId: string, transactionId: string) {
    const existing = await getOwnedTransaction (userId, transactionId);

    if (existing.source === 'imported') {
        throw new AppError(400, 'Only manual transactions can be deleted');
    }

    await db.delete(transactionsTable).where(eq(transactionsTable.id, transactionId));
}