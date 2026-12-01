/** A category pick's one list: the suggestions moved to the top, best first, each listed once. */
export type SuggestedFirst<T> = {
  items: T[];
  /** The ids that moved up, which the pick marks with the sparkle. */
  suggested: ReadonlySet<string>;
};

/**
 * Orders a pick's list with the suggestions on top and the rest in their own order. An id the list
 * does not hold is dropped, so every marked id is a listed item.
 */
export function suggestedFirst<T>(
  items: readonly T[],
  suggestedIds: readonly string[],
  idOf: (item: T) => string,
): SuggestedFirst<T> {
  const byId = new Map(items.map((item) => [idOf(item), item]));
  const top = [...new Set(suggestedIds)].flatMap((id) => byId.get(id) ?? []);
  const suggested = new Set(top.map(idOf));
  return { items: [...top, ...items.filter((item) => !suggested.has(idOf(item)))], suggested };
}
