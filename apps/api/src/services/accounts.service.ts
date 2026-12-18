import { and, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { accountsTable } from "../db/schema.js";
import { NotFoundError } from "../lib/errors.js";

export async function listAccounts(userId: string) {
    const userAccounts = await db.query.accountsTable.findMany({
        where: eq(accountsTable.userId, userId),
        orderBy: accountsTable.name
    });
    return userAccounts;
}

export async function getAccount(userId: string, accountId: string) {
    const account = await db.query.accountsTable.findFirst({
        where : and(eq(accountsTable.id, accountId), eq(accountsTable.userId, userId))
    });
    if (!account) {
        throw new NotFoundError('Account not found');
    }
    return account;
}