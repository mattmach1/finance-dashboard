import express, { type Request, type Response } from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { listAccounts } from '../services/accounts.service.js';
import { getUserId } from '../lib/auth.js';

export const accountsRouter = express.Router();

accountsRouter.use(attachCurrentUser);

accountsRouter.get('/', async (req: Request, res: Response) => {
    const userId = getUserId(req);
    const userAccounts = await listAccounts(userId);
    res.json({ accounts: userAccounts });
});