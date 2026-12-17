import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { accountsTable } from "../db/schema.js";

export async function listAccounts(userId: string) {
    const userAccounts = await db.query.accountsTable.findMany({
        where: eq(accountsTable.userId, userId),
        orderBy: accountsTable.name
    });
    return userAccounts
}