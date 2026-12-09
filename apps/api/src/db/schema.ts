
import { sql } from "drizzle-orm";
import { uuid, pgTable, varchar, timestamp, text, bigint, index, pgEnum, unique, date, check } from "drizzle-orm/pg-core";

export const accountTypeEnum = pgEnum('account_type', [ 'checking', 'savings', 'credit_card', 'cash' ]);
export const providerEnum = pgEnum('connection_provider', ['mock', 'plaid']);
export const categoryKindEnum = pgEnum('category_kind', [ 'income', 'expense', 'transfer' ]);
export const transactionSourceEnum = pgEnum('transaction_source', [ 'manual', 'imported' ]);
export const transferMatchedByEnum = pgEnum('transfer_matched_by', [ 'auto', 'user' ]);

export const usersTable = pgTable('users', {
    id: uuid().defaultRandom().primaryKey(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    passwordHash: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
});

export const connectionsTable = pgTable('connections', {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid().references(() => usersTable.id, { onDelete: 'cascade' }).notNull(),
    provider: providerEnum().notNull(),
    institutionName: text().notNull(),
    accessToken: text(),
    syncCursor: text(),
    lastSyncedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
}, (table) => [
    index('connections_user_id_idx').on(table.userId)
]);

export const accountsTable = pgTable('accounts', {
    id: uuid().defaultRandom().primaryKey(),
    name: varchar({ length: 255 }).notNull(),
    openingBalanceCents: bigint({ mode: 'number' }).default(0).notNull(),
    reportedBalanceCents: bigint({ mode: 'number' }),
    accountType: accountTypeEnum().notNull(),
    userId: uuid().references(() => usersTable.id, { onDelete: 'cascade' }).notNull(),
    connectionId: uuid().references(() => connectionsTable.id, { onDelete: 'cascade' }),
    externalId: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()), 
}, (table) => [
    index('accounts_user_id_idx').on(table.userId),
    // Prevents a re-sync from creating the same account twice
    unique('accounts_connection_external_id_unique').on(table.connectionId, table.externalId)
]);

export const categoriesTable = pgTable('categories', {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid().references(() => usersTable.id, { onDelete: 'cascade' }).notNull(),
    name: text().notNull(),
    kind: categoryKindEnum().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()), 
}, (table) => [
    unique('categories_user_id_name_unique').on(table.userId, table.name)
]);

export const transactionsTable = pgTable('transactions', {
    id: uuid().defaultRandom().primaryKey(),
    accountId: uuid().references(() => accountsTable.id, { onDelete: 'cascade' }).notNull(),
    categoryId: uuid().references(() => categoriesTable.id, { onDelete: 'set null' }),
    amountCents: bigint({ mode: 'number' }).notNull(),
    date: date({ mode: 'string' }).notNull(),
    description: text().notNull(),
    source: transactionSourceEnum().notNull(),
    externalId: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
}, (table) => [
    index('transactions_account_id_date_idx').on(table.accountId, table.date),
    unique('transactions_account_id_external_id_unique').on(table.accountId, table.externalId),
    check('transactions_amount_cents_nonzero', sql`${table.amountCents} <> 0`)
]);

export const transfersTable = pgTable('transfers', {
    id: uuid().defaultRandom().primaryKey(),
    outflowTransactionId: uuid().references(() => transactionsTable.id, { onDelete: 'cascade' }).notNull().unique(),
    inflowTransactionId: uuid().references(() => transactionsTable.id, { onDelete: 'cascade' }).notNull().unique(),
    matchedBy: transferMatchedByEnum().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, (table) => [
    check('transfers_legs_not_equal', sql`${table.outflowTransactionId} <> ${table.inflowTransactionId}`)
]);

export const budgetsTable = pgTable('budgets', {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid().references(() => usersTable.id, { onDelete: 'cascade' }).notNull(),
    categoryId: uuid().references(() => categoriesTable.id, { onDelete: 'cascade' }).notNull(),
    amountCents: bigint({ mode: 'number' }).notNull(),
    effectiveFrom: date({ mode: 'string' }).notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
}, (table) => [
    unique('budgets_category_id_effective_from_unique').on(table.categoryId, table.effectiveFrom),
    check('budgets_amount_cents_positive', sql`${table.amountCents} > 0`),
    check('budgets_effective_from_first_of_month', sql`extract(day from ${table.effectiveFrom}) = 1`),
    index('budgets_user_id_idx').on(table.userId),
]);