import type { Request } from "express";
import { AppError } from "./errors.js";

export function getUserId(req: Request): string {
    const userId = req.userId;
    if (!userId) {
        throw new AppError(401, 'Not authenticated');
    }
    return userId;
}