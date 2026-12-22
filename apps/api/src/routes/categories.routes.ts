import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { getUserId } from '../lib/auth.js';
import { listCategories } from '../services/categories.service.js';

export const categoriesRouter = express.Router();

categoriesRouter.use(attachCurrentUser);

categoriesRouter.get('/', async (req, res) => {
    const userId = getUserId(req);
    const categories = await listCategories(userId);
    res.json({ categories });
});