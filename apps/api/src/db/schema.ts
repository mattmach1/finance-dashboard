import { uuid, pgTable, varchar, timestamp, text, bigint, index } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
    id: uuid().defaultRandom().primaryKey(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    passwordHash: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
});

export const accountTable = pgTable("account", {
    id: uuid().defaultRandom().primaryKey(),
    name: varchar({ length: 255 }).notNull(),
    openingBalanceCents: bigint({ mode: 'number' }).default(0).notNull(),
    reportedBalanceCents: bigint({ mode: 'number' }),
    userId: uuid().references(() => usersTable.id, { onDelete: 'cascade' }).notNull() 
}, (table) => [
    index('account_user_index').on(table.userId)
])