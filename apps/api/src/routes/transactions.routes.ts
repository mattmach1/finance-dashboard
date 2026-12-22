import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { getUserId } from '../lib/auth.js';
import { createTransaction, listTransactions, updateTransaction, deleteTransaction } from '../services/transactions.service.js';
import { listTransactionsQuerySchema, createTransactionSchema, updateTransactionSchema } from '../schemas/transactions.js';
import { idParamsSchema } from '../schemas/common.js';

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

transactionsRouter.patch('/:id', async (req, res) => {
    const userId = getUserId(req);
    const { id } = idParamsSchema.parse(req.params);
    const input = updateTransactionSchema.parse(req.body);

    const transaction = await updateTransaction(userId, id, input);
    res.json({ transaction });
});

transactionsRouter.delete('/:id', async (req, res) => {
    const userId = getUserId(req);
    const { id } = idParamsSchema.parse(req.params);

    await deleteTransaction(userId, id);
    res.status(204).end();
});
