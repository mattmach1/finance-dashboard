export function monthRange(month: string): { start: string; end: string } {
    const [yearPart, monthPart] = month.split('-');
    const year = Number(yearPart);
    const monthNumber = Number(monthPart);

    if (!Number.isInteger(year) || !Number.isInteger(monthNumber)) {
        throw new Error(`Invalid month: ${month}`);
    }

    const nextYear = monthNumber === 12 ? year + 1 : year;
    const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;

    return {
        start: `${month}-01`,
        end: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
    };
}