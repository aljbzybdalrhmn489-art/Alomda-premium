/**
 * Counts for the "My account" home, read from Salla's own lists. Salla's
 * orders and wishlist APIs return no total, only pages, so a count is the
 * items of each page until the last one. To keep the page light it stops
 * after `maxPages`: the count is then a floor, shown as "N+", never a guess.
 */
export interface PagedCount {
  count: number;
  /** More items exist past the pages read: show `count+`. */
  more: boolean;
}

/** Pages read at most for one count. */
export const MAX_COUNT_PAGES = 5;

/**
 * Walks a paged list: `fetchPage(cursor)` returns the page's items and the
 * next cursor (a page number or a cursor string, `null` / empty at the end).
 */
export async function countPages<C>(
  fetchPage: (cursor: C | undefined) => Promise<{ items: unknown[]; next: C | null | undefined }>,
  maxPages = MAX_COUNT_PAGES
): Promise<PagedCount> {
  let count = 0;
  let cursor: C | undefined;
  for (let page = 0; page < maxPages; page++) {
    const { items, next } = await fetchPage(cursor);
    count += items.length;
    if (next === null || next === undefined || next === ('' as unknown as C)) {
      return { count, more: false };
    }
    cursor = next;
  }
  return { count, more: true };
}

/** "12", "50+" — with the store's digits from `formatNumber`. */
export function countLabel(c: PagedCount, formatNumber: (n: number) => string = String): string {
  return c.more ? `${formatNumber(c.count)}+` : formatNumber(c.count);
}

/**
 * Whether the customer has a wallet in this store: the same two signals
 * `<salla-user-menu>` checks before it shows its wallet row.
 */
export function walletAvailable(features: unknown, canAccessWallet: unknown): boolean {
  if (canAccessWallet === true) return true;
  return Array.isArray(features) && features.includes('customer-wallet');
}

/**
 * Where a list's `next` link (`…?page=3` or `…?cursor=abc`) continues, as
 * `product.list` takes it; `null` at the end.
 */
export function nextListPosition(
  next: string | null | undefined
): { page: number } | { cursor: string } | null {
  if (!next) return null;
  const cursor = /[?&]cursor=([^&]+)/.exec(next);
  if (cursor) return { cursor: decodeURIComponent(cursor[1]) };
  const page = /[?&]page=(\d+)/.exec(next);
  if (page) return { page: Number(page[1]) };
  return { cursor: next };
}
