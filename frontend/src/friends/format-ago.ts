/** "12 min ago", "3 h ago", "2 days ago"... in the app language (Intl). */
export const formatAgo = (date: string | Date, language: string, now = Date.now()): string => {
    const seconds = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
    const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' });

    if (seconds < 60)
        return format.format(0, 'minute');
    if (seconds < 60 * 60)
        return format.format(-Math.floor(seconds / 60), 'minute');
    if (seconds < 24 * 60 * 60)
        return format.format(-Math.floor(seconds / 3600), 'hour');
    return format.format(-Math.floor(seconds / 86400), 'day');
};
