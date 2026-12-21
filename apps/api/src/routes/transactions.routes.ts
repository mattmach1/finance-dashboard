import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { getUserId } from '../lib/auth.js';
import { createTransaction, listTransactions } from '../services/transactions.service.js';
import { listTransactionsQuerySchema, createTransactionSchema } from '../schemas/transactions.js';

export const transactionsRouter = express.Router();

transactionsRouter.use(attachCurrentUser);

transactionsRouter.get('/', async (req, res) => {
    const userId = getUserId(req);
    const filters = listTransactionsQuerySchema.parse(req.query);
    const transactions = await listTransactions(userId, filters);
    res.json({ transactions });
});

transactionsRouter.post('/', async (req, res) => {
    const userId = getUserId(req);
    const input = createTransactionSchema.parse(req.body);
    const transaction = await createTransaction(userId, input);
    res.status(201).json({ transaction });
});
