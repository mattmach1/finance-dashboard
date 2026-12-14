import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import { db } from './db/index.js';
import { sql } from 'drizzle-orm';

const app: Express = express();
const port = Number(process.env.PORT ?? 3000);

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

app.listen(port, () => {
    console.log(`App listening on port ${port}`);
});