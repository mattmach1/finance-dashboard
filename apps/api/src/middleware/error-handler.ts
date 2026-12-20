import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export function handleError(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { message: err.message } });
    } else if (err instanceof ZodError) {
        res.status(400).json({
            error: {
                message: 'Invalid request',
                details: err.issues.map((issue) => ({
                    path: issue.path.map(String).join('.'),
                    message: issue.message,
                })),
            },
        });
    } else {
        console.error(err);
        res.status(500).json({ error: { message: 'Internal server error' } });
    }
}