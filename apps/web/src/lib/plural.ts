/** "1 visit", "3 visits". */
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** As `plural`, with the count in thousands groups, and a form for the many when adding s is wrong. */
export const pluralGrouped = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
