import express from 'express';
import { attachCurrentUser } from '../middleware/current-user.js';
import { getUserId } from '../lib/auth.js';
import { listCategories, createCategory } from '../services/categories.service.js';
import { createCategorySchema } from '../schemas/categories.js';

export const categoriesRouter = express.Router();

categoriesRouter.use(attachCurrentUser);

categoriesRouter.get('/', async (req, res) => {
    const userId = getUserId(req);
    const categories = await listCategories(userId);
    res.json({ categories });
});

categoriesRouter.post('/', async (req, res) => {
    const userId = getUserId(req);
    const input = createCategorySchema.parse(req.body);
    const category = await createCategory(userId, input);
    res.status(201).json({ category });

})