/**
 * The list without repeats: the first item with a given `id` stays where it
 * is, later ones with the same `id` are dropped. Ids compare as strings, so
 * `7` and `'7'` are the same product. Items without an id are kept as they are.
 */
export function uniqueById<T extends { id?: unknown }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (item.id === undefined || item.id === null || item.id === '') return true;
    const key = String(item.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
