import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { listAccounts } from '../services/accounts.service.js';
import { getUserId } from '../lib/auth.js';
import { getAccount } from '../services/accounts.service.js';
import { idParamsSchema } from '../schemas/common.js';

export const accountsRouter = express.Router();

accountsRouter.use(attachCurrentUser);

accountsRouter.get('/', async (req, res) => {
    const userId = getUserId(req);
    const userAccounts = await listAccounts(userId);
    res.json({ accounts: userAccounts });
});

accountsRouter.get('/:id', async (req, res) => {
    const userId = getUserId(req);
    const { id } = idParamsSchema.parse(req.params);

    const account = await getAccount(userId, id);
    res.json({ account });
});