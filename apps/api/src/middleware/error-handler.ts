import type { Request, Response, NextFunction } from "express";
import { AppError } from "../lib/errors.js";

export function handleError(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { message: err.message } });
    } else {
        console.error(err);
        res.status(500).json({ error: { message: 'Internal server error' } });
    }
}