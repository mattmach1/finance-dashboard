import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from './index.js';
import {
    accountsTable,
    budgetsTable,
    categoriesTable,
    connectionsTable,
    transactionsTable,
    transfersTable,
    usersTable,
} from './schema.js';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const DEV_USER = {
    name: 'Demo User',
    email: 'demo@example.com',
    password: 'password123',
};

const MONTHS_OF_HISTORY = 6;
const RANDOM_SEED = 42;

type CategoryKind = 'income' | 'expense' | 'transfer';

const CATEGORIES = [
    { name: 'Salary', kind: 'income' },
    { name: 'Freelance', kind: 'income' },
    { name: 'Interest', kind: 'income' },
    { name: 'Rent', kind: 'expense' },
    { name: 'Groceries', kind: 'expense' },
    { name: 'Dining Out', kind: 'expense' },
    { name: 'Transportation', kind: 'expense' },
    { name: 'Utilities', kind: 'expense' },
    { name: 'Subscriptions', kind: 'expense' },
    { name: 'Shopping', kind: 'expense' },
    { name: 'Entertainment', kind: 'expense' },
    { name: 'Transfer', kind: 'transfer' },
] as const satisfies readonly { name: string; kind: CategoryKind }[];

type CategoryName = (typeof CATEGORIES)[number]['name'];

type AccountKey = 'checking' | 'savings' | 'creditCard' | 'cash';

const ACCOUNTS: {
    key: AccountKey;
    name: string;
    accountType: 'checking' | 'savings' | 'credit_card' | 'cash';
    linked: boolean;
    startingBalanceCents: number;
}[] = [
    { key: 'checking', name: 'Everyday Checking', accountType: 'checking', linked: true, startingBalanceCents: 400_000 },
    { key: 'savings', name: 'High-Yield Savings', accountType: 'savings', linked: true, startingBalanceCents: 800_000 },
    { key: 'creditCard', name: 'Rewards Credit Card', accountType: 'credit_card', linked: true, startingBalanceCents: 0 },
    { key: 'cash', name: 'Cash', accountType: 'cash', linked: false, startingBalanceCents: 20_000 },
];

// Monthly budgets. A second Dining Out row later shows a budget change over time.
const BUDGETS: { category: CategoryName; amountCents: number; monthsAgo: number }[] = [
    { category: 'Groceries', amountCents: 60_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
    { category: 'Dining Out', amountCents: 30_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
    { category: 'Dining Out', amountCents: 35_000, monthsAgo: 2 },
    { category: 'Transportation', amountCents: 20_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
    { category: 'Shopping', amountCents: 25_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
    { category: 'Entertainment', amountCents: 15_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
    { category: 'Subscriptions', amountCents: 4_000, monthsAgo: MONTHS_OF_HISTORY - 1 },
];

// ---------------------------------------------------------------------------
// Safety guard: never seed anything except a local database
// ---------------------------------------------------------------------------

function assertLocalDatabase(): void {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        throw new Error('DATABASE_URL is not set');
    }

    const { hostname } = new URL(databaseUrl);
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
        throw new Error(`Refusing to seed a non-local database (host: ${hostname})`);
    }
}

// ---------------------------------------------------------------------------
// Seeded random numbers, so every run produces the same amounts
// ---------------------------------------------------------------------------

function createRandom(seed: number): () => number {
    // mulberry32: a tiny, well-known seeded pseudo-random generator
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
}

const random = createRandom(RANDOM_SEED);

function randomInt(min: number, max: number): number {
    return Math.floor(random() * (max - min + 1)) + min;
}

function chance(probability: number): boolean {
    return random() < probability;
}

function pick<T>(items: readonly T[]): T {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) {
        throw new Error('pick() called with an empty array');
    }
    return item;
}

// ---------------------------------------------------------------------------
// Date helpers (local calendar days, formatted as YYYY-MM-DD)
// ---------------------------------------------------------------------------

function toDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

function daysBetween(a: Date, b: Date): number {
    return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function firstOfMonth(monthsAgo: number, today: Date): string {
    return toDateString(new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1));
}

// ---------------------------------------------------------------------------
// Data generation (no database access, so it can be reused by the mock provider)
// ---------------------------------------------------------------------------

interface GeneratedTransaction {
    account: AccountKey;
    category: CategoryName;
    amountCents: number;
    date: string;
    description: string;
    externalId: string | null;
}

interface GeneratedTransfer {
    outflowExternalId: string;
    inflowExternalId: string;
}

function generateTransactions(today: Date): {
    transactions: GeneratedTransaction[];
    transfers: GeneratedTransfer[];
} {
    const transactions: GeneratedTransaction[] = [];
    const transfers: GeneratedTransfer[] = [];
    let externalIdCounter = 0;

    // Cash transactions are entered by hand, so they have no external id.
    function add(transaction: Omit<GeneratedTransaction, 'externalId'>): string | null {
        const externalId =
            transaction.account === 'cash'
                ? null
                : `mock_txn_${String(++externalIdCounter).padStart(5, '0')}`;
        transactions.push({ ...transaction, externalId });
        return externalId;
    }

    function addTransfer(
        from: AccountKey,
        to: AccountKey,
        amountCents: number,
        date: string,
        outflowDescription: string,
        inflowDescription: string,
    ): void {
        const outflowId = add({ account: from, category: 'Transfer', amountCents: -amountCents, date, description: outflowDescription });
        const inflowId = add({ account: to, category: 'Transfer', amountCents, date, description: inflowDescription });
        if (outflowId && inflowId) {
            transfers.push({ outflowExternalId: outflowId, inflowExternalId: inflowId });
        }
    }

    // Credit card spending per month ("YYYY-MM" -> cents), used to size the card payment
    const cardSpendByMonth = new Map<string, number>();
    function addCardPurchase(category: CategoryName, amountCents: number, date: string, description: string): void {
        add({ account: 'creditCard', category, amountCents: -amountCents, date, description });
        const monthKey = date.slice(0, 7);
        cardSpendByMonth.set(monthKey, (cardSpendByMonth.get(monthKey) ?? 0) + amountCents);
    }

    const start = new Date(today.getFullYear(), today.getMonth() - (MONTHS_OF_HISTORY - 1), 1);
    let firstFriday: Date | undefined;

    for (let day = new Date(start); day <= today; day = addDays(day, 1)) {
        const date = toDateString(day);
        const dayOfMonth = day.getDate();
        const dayOfWeek = day.getDay(); // 0 = Sunday ... 6 = Saturday

        // --- Income (checking) ---
        if (dayOfWeek === 5) {
            firstFriday ??= day;
            if (daysBetween(firstFriday, day) % 14 === 0) {
                add({ account: 'checking', category: 'Salary', amountCents: 245_000, date, description: 'ACME CORP PAYROLL' });
            }
        }
        if (dayOfMonth === 18 && chance(0.5)) {
            add({ account: 'checking', category: 'Freelance', amountCents: randomInt(30_000, 80_000), date, description: 'CLIENT PAYMENT - FREELANCE' });
        }
        if (dayOfMonth === 28) {
            add({ account: 'savings', category: 'Interest', amountCents: randomInt(2_400, 3_000), date, description: 'INTEREST PAYMENT' });
        }

        // --- Bills (checking) ---
        if (dayOfMonth === 1) {
            add({ account: 'checking', category: 'Rent', amountCents: -165_000, date, description: 'RIVERSIDE APARTMENTS RENT' });
        }
        if (dayOfMonth === 15) {
            add({ account: 'checking', category: 'Utilities', amountCents: -randomInt(9_000, 16_000), date, description: 'CITY POWER & WATER' });
        }
        if (dayOfMonth === 20) {
            add({ account: 'checking', category: 'Utilities', amountCents: -6_500, date, description: 'MOBILE CARRIER AUTOPAY' });
        }

        // --- Transfers (paired legs) ---
        if (dayOfMonth === 5) {
            addTransfer('checking', 'savings', 30_000, date, 'TRANSFER TO SAVINGS', 'TRANSFER FROM CHECKING');
        }
        if (dayOfMonth === 25) {
            const previousMonth = toDateString(new Date(day.getFullYear(), day.getMonth() - 1, 1)).slice(0, 7);
            const statementCents = cardSpendByMonth.get(previousMonth) ?? 0;
            if (statementCents > 0) {
                addTransfer('checking', 'creditCard', statementCents, date, 'PAYMENT TO REWARDS CARD', 'PAYMENT RECEIVED - THANK YOU');
            }
        }

        // --- Everyday spending (credit card) ---
        if ((dayOfWeek === 2 || dayOfWeek === 6) && chance(0.85)) {
            addCardPurchase('Groceries', randomInt(4_500, 14_000), date, pick(['GREENLEAF GROCERY', 'CORNER MARKET', 'VALUEMART GROCERY']));
        }
        if (chance(0.35)) {
            addCardPurchase('Dining Out', randomInt(1_200, 6_500), date, pick(['BLUE DOOR CAFE', 'TACO STAND', 'NOODLE HOUSE', 'PIZZA PLACE', 'BEAN & LEAF COFFEE']));
        }
        if (dayOfWeek === 1 && chance(0.8)) {
            addCardPurchase('Transportation', randomInt(3_500, 6_000), date, pick(['QUICKFUEL GAS', 'CITY GAS & GO']));
        }
        if (dayOfMonth === 9) {
            addCardPurchase('Subscriptions', 1_599, date, 'STREAMFLIX SUBSCRIPTION');
        }
        if (dayOfMonth === 14) {
            addCardPurchase('Subscriptions', 1_099, date, 'TUNEBOX MUSIC');
        }
        if (chance(0.07)) {
            addCardPurchase('Shopping', randomInt(2_500, 15_000), date, pick(['ONLINE MARKETPLACE', 'HOME GOODS STORE', 'OUTFITTERS CO']));
        }
        if ((dayOfWeek === 5 || dayOfWeek === 6) && chance(0.25)) {
            addCardPurchase('Entertainment', randomInt(1_500, 8_000), date, pick(['CINEMA 8', 'BOWLING LANES', 'LIVE MUSIC HALL']));
        }

        // --- Manual cash spending ---
        if (dayOfWeek === 0 && chance(0.5)) {
            const isMarket = chance(0.5);
            add({
                account: 'cash',
                category: isMarket ? 'Groceries' : 'Dining Out',
                amountCents: -randomInt(500, 2_500),
                date,
                description: isMarket ? 'Farmers market' : 'Coffee',
            });
        }
    }

    return { transactions, transfers };
}

// ---------------------------------------------------------------------------
// Database writes
// ---------------------------------------------------------------------------

async function seed(): Promise<void> {
    assertLocalDatabase();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const passwordHash = await bcrypt.hash(DEV_USER.password, 10);
    const { transactions, transfers } = generateTransactions(today);

    await db.transaction(async (tx) => {
        // Deleting the dev user cascades to everything they own, so reruns start clean.
        await tx.delete(usersTable).where(eq(usersTable.email, DEV_USER.email));

        const [user] = await tx
            .insert(usersTable)
            .values({ name: DEV_USER.name, email: DEV_USER.email, passwordHash })
            .returning();
        if (!user) {
            throw new Error('Failed to create dev user');
        }

        const categories = await tx
            .insert(categoriesTable)
            .values(CATEGORIES.map((category) => ({ userId: user.id, name: category.name, kind: category.kind })))
            .returning();
        const categoryIds = new Map(categories.map((category) => [category.name, category.id]));
        function categoryId(name: CategoryName): string {
            const id = categoryIds.get(name);
            if (!id) {
                throw new Error(`Missing category: ${name}`);
            }
            return id;
        }

        const [connection] = await tx
            .insert(connectionsTable)
            .values({ userId: user.id, provider: 'mock', institutionName: 'Mock Bank', lastSyncedAt: new Date() })
            .returning();
        if (!connection) {
            throw new Error('Failed to create connection');
        }

        const accountIds = {} as Record<AccountKey, string>;
        for (const account of ACCOUNTS) {
            const totalCents = transactions
                .filter((transaction) => transaction.account === account.key)
                .reduce((sum, transaction) => sum + transaction.amountCents, 0);

            const [created] = await tx
                .insert(accountsTable)
                .values({
                    userId: user.id,
                    name: account.name,
                    accountType: account.accountType,
                    connectionId: account.linked ? connection.id : null,
                    externalId: account.linked ? `mock_acct_${account.key}` : null,
                    // Manual accounts: balance = opening balance + transactions.
                    // Linked accounts: the "bank" reports the current balance.
                    openingBalanceCents: account.linked ? 0 : account.startingBalanceCents,
                    reportedBalanceCents: account.linked ? account.startingBalanceCents + totalCents : null,
                })
                .returning();
            if (!created) {
                throw new Error(`Failed to create account: ${account.name}`);
            }
            accountIds[account.key] = created.id;
        }

        const insertedTransactions = await tx
            .insert(transactionsTable)
            .values(
                transactions.map((transaction) => ({
                    accountId: accountIds[transaction.account],
                    categoryId: categoryId(transaction.category),
                    amountCents: transaction.amountCents,
                    date: transaction.date,
                    description: transaction.description,
                    source: transaction.externalId ? ('imported' as const) : ('manual' as const),
                    externalId: transaction.externalId,
                })),
            )
            .returning({ id: transactionsTable.id, externalId: transactionsTable.externalId });

        const transactionIdsByExternalId = new Map(
            insertedTransactions
                .filter((row): row is { id: string; externalId: string } => row.externalId !== null)
                .map((row) => [row.externalId, row.id]),
        );
        function transactionId(externalId: string): string {
            const id = transactionIdsByExternalId.get(externalId);
            if (!id) {
                throw new Error(`Missing transaction: ${externalId}`);
            }
            return id;
        }

        if (transfers.length > 0) {
            await tx.insert(transfersTable).values(
                transfers.map((transfer) => ({
                    outflowTransactionId: transactionId(transfer.outflowExternalId),
                    inflowTransactionId: transactionId(transfer.inflowExternalId),
                    matchedBy: 'auto' as const,
                })),
            );
        }

        await tx.insert(budgetsTable).values(
            BUDGETS.map((budget) => ({
                userId: user.id,
                categoryId: categoryId(budget.category),
                amountCents: budget.amountCents,
                effectiveFrom: firstOfMonth(budget.monthsAgo, today),
            })),
        );
    });

    console.log(`Seeded ${DEV_USER.email} (password: ${DEV_USER.password})`);
    console.log(`  ${transactions.length} transactions, ${transfers.length} paired transfers, ${BUDGETS.length} budgets`);
}

seed()
    .catch((error: unknown) => {
        console.error('Seed failed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        // Close the connection pool, otherwise Node keeps running after the script finishes.
        await db.$client.end();
    });