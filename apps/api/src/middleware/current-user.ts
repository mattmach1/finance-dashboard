import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { usersTable } from '../db/schema.js';
import { AppError } from '../lib/errors.js';

export const attachCurrentUser = async (req: Request, _res: Response, next: NextFunction) => {
    const userEmail = process.env.DEV_USER_EMAIL;
    if (!userEmail) throw new Error('DEV_USER_EMAIL is not set');
    
    const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.email, userEmail),
        columns: { id: true }
    });
    if (!user) {
        return next(new AppError(401, 'Not Authenticated'));
    }
    req.userId = user.id;
    next();
}