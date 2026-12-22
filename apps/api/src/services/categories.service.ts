import { db } from "../db/index.js";
import { categoriesTable } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import type { CreateCategoryInput } from "../schemas/categories.js";
import { isUniqueViolation } from "../lib/db-errors.js";

export async function assertCategoryBelongsToUser(userId: string, categoryId: string): Promise<void> {
    const [category] = await db
        .select({ id: categoriesTable.id })
        .from(categoriesTable)
        .where(and(eq(categoriesTable.id, categoryId),
            eq(categoriesTable.userId, userId)))
        .limit(1);

    if (!category) {
        throw new NotFoundError('Category not found');
    }
}

export async function listCategories(userId: string) {
    const categories = await db.select({
        id: categoriesTable.id,
        name: categoriesTable.name,
        kind: categoriesTable.kind,
    })
        .from(categoriesTable)
        .where(eq(categoriesTable.userId, userId))
        .orderBy(categoriesTable.name);

    return categories;
}

export async function createCategory(userId: string, input: CreateCategoryInput) {
    try {
        const [category] = await db
            .insert(categoriesTable)
            .values({ ...input, userId })
            .returning();

        return category;
    } catch (error) {
        if (isUniqueViolation(error)) {
            throw new ConflictError('A category with this name already exists')
        }
        throw error;
    }
}
