import express, { type Express, type Request, type Response } from 'express';
import { db } from './db/index.js';
import { sql } from 'drizzle-orm';
import { handleError } from './middleware/error-handler.js';
import { NotFoundError } from './lib/errors.js';
import { accountsRouter } from './routes/accounts.routes.js';
import { transactionsRouter } from './routes/transactions.routes.js';
import { categoriesRouter } from './routes/categories.routes.js';

export const app: Express = express();
app.use(express.json());

app.get('/api/health', async (_req: Request, res: Response) => {
    try {
        await db.execute(sql`select 1`);
        res.status(200).json({
            status: 'ok',
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Health check: database unreachable', error);
        res.status(503).json({
            status: 'error',
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    }
});

app.use('/api/accounts', accountsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/categories', categoriesRouter);

// Catch requests with no matching route
app.use((_req, _res, next) => {
    next(new NotFoundError('Route not found'));
});

app.use(handleError);