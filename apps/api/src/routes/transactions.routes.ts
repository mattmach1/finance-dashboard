import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { getUserId } from '../lib/auth.js';
import { listTransactions } from '../services/transactions.service.js';
import { listTransactionsQuerySchema } from '../schemas/transactions.js';

export const transactionsRouter = express.Router();

transactionsRouter.use(attachCurrentUser);

transactionsRouter.get('/', async (req, res) => {
    const userId = getUserId(req);
    const filters = listTransactionsQuerySchema.parse(req.query);
    
    const transactions = await listTransactions(userId, filters);
    res.json({ transactions });
});
