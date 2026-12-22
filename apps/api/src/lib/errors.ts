export class AppError extends Error {
    readonly statusCode: number;
    constructor(statusCode: number, message: string) {
        super(message);

        this.statusCode = statusCode;
        this.name = new.target.name;
    }
}

export class NotFoundError extends AppError {
    constructor(message: string = 'Not found') {
        super(404, message);
    }
}

export class ConflictError extends AppError {
    constructor(message: string = 'Resource already exists') {
        super(409, message);
    }
}