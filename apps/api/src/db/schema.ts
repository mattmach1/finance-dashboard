import { uuid, pgTable, varchar, timestamp, text, bigint, index, pgEnum, unique } from "drizzle-orm/pg-core";

export const accountTypeEnum = pgEnum('account_type', [ 'checking', 'savings', 'credit_card', 'cash' ]);
export const providerEnum = pgEnum('connection_provider', ['mock', 'plaid']);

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
    unique('accounts_connection_external_id_unique').on(table.connectionId, table.externalId),
]);