import { and, eq, gte, lt, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { accountsTable, categoriesTable, transactionsTable } from "../db/schema.js";
import { monthRange } from "../lib/dates.js";
import type { ListTransactionsQuery } from "../schemas/transactions.js";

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