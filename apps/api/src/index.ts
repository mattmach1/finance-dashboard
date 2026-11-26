import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import { drizzle } from 'drizzle-orm/node-postgres';


const app: Express = express();
const port = 3000;

const db = drizzle(process.env.DATABASE_URL!);

app.get('/', (req: Request, res: Response) => {
    res.send('Hello');
});

app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
        status: 'ok',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.listen(port, () => {
    console.log(`App listening on port ${port}`);
});