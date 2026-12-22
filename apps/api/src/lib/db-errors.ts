export function isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof Error)) {
        return false;
    }
    const cause = error.cause as { code?: string } | undefined;
    return cause?.code === '23505';
}