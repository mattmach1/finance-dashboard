import { z } from 'zod';
import { categoryKindEnum } from '../db/schema.js';

export const createCategorySchema = z.object({
    name: z.string().trim().min(1).max(255),
    kind: z.enum(categoryKindEnum.enumValues),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;