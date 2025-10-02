

export const getStartOfWeek = (timestamp: number) => {
    const date = new Date(timestamp);
    const day = date.getUTCDay();
    const diff = (day === 0 ? -6 : 1) - day;
    const startOfWeek = new Date(date.setUTCDate(date.getUTCDate() + diff));
    startOfWeek.setUTCHours(0, 0, 0, 0);
    return startOfWeek.getTime() + 1;
};

export const getStartOfMonth = (timestamp) => {
    const date = new Date(timestamp);
    date.setUTCDate(1);
    date.setUTCHours(0, 0, 0, 0);
    return date.getTime() + 1;
};

export const getStartOfDay = (timestamp: number) => {
    return timestamp - timestamp % 86_400_000 + 1
}

export const getEndOfDay = (timestamp: number) => {
    return timestamp - timestamp % 86_400_000 + 86_400_000
}

export const getTimeUntilEndOfDay = (timestamp: number) => {
    return getEndOfDay(timestamp) - timestamp
}