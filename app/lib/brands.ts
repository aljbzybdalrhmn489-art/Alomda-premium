/**
 * Store brands: the pure helpers shared by the home brands strip and the
 * brands page. All data comes from Salla's brands API (`api/brands`):
 * `brand.list(page)` gives one page (`items`) and the next page's cursor
 * (`next`, null on the last page). Nothing here holds a brand of its own.
 */

/** The fields of a Salla brand these pieces read. */
export interface BrandLike {
  id: number | string;
  name: string;
  logo?: string | null;
  url?: string | null;
  ar_char?: string;
  en_char?: string;
  metadata?: { title?: string } | null;
}

export interface BrandsPage<B> {
  items: B[];
  next: string | null;
}

/**
 * The brand's own page in this theme, `/brands/{id}` (the engine's brand
 * product list, as the engine's brands directory links it). The record's `url`
 * is the store's absolute address, which the engine redirects to that same
 * route; it is the fallback for a brand without a numeric id.
 */
export function brandHref(brand: BrandLike): string {
  const id = String(brand.id ?? '').trim();
  if (/^\d+$/.test(id)) return `/brands/${id}`;
  return brand.url || '/brands';
}

/** The page number in a Salla cursor (`…/brands?page=3`), or 0. */
export const cursorPage = (next: string | null | undefined): number =>
  Number(next?.match(/[?&]page=(\d+)/)?.[1]) || 0;

/** Brands in their first order, each id once (pages may overlap while a store edits its brands). */
export function uniqueBrands<B extends BrandLike>(list: B[]): B[] {
  const seen = new Set<string>();
  return list.filter((b) => {
    if (!b) return false;
    const key = String(b.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Text folded for a forgiving search: lower case, Arabic diacritics and
 * tatweel removed, alef / yeh / teh marbuta / waw-hamza variants unified, so
 * «لوريال» finds «لوريـال» and «أ» finds «ا».
 */
export function foldText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whether the brand's name (or its SEO title, often the Latin name) holds the query. */
export function brandMatches(brand: BrandLike, query: string): boolean {
  const q = foldText(query);
  if (!q) return true;
  return [brand.name, brand.metadata?.title].some((v) => foldText(v).includes(q));
}

/** The brand's index letter in the page's language (Salla's `ar_char` / `en_char`). */
export const brandLetter = (brand: BrandLike, locale: string): string =>
  (locale === 'ar' ? brand.ar_char : brand.en_char)?.trim() || '#';

/** The letters the store's brands start with, sorted, for the letter filter. */
export function brandLetters(brands: BrandLike[], locale: string): string[] {
  const letters = [...new Set(brands.map((b) => brandLetter(b, locale)))];
  return letters.sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b, locale)));
}

/**
 * Reads brands page after page, following Salla's cursor, until the list ends
 * or `limit` brands are in hand. `fetchPage(0)` is the first page. Stops at a
 * page that fails or returns nothing, keeping what came before.
 */
export async function collectBrands<B extends BrandLike>(
  fetchPage: (page: number) => Promise<BrandsPage<B>>,
  limit = Infinity,
  maxPages = 50
): Promise<B[]> {
  const out: B[] = [];
  let page = 0;
  for (let i = 0; i < maxPages; i++) {
    const res = await fetchPage(page).catch(() => null);
    if (!res || !res.items.length) break;
    out.push(...res.items);
    if (uniqueBrands(out).length >= limit) break;
    const next = cursorPage(res.next);
    if (!res.next || next <= page) break;
    page = next;
  }
  return uniqueBrands(out).slice(0, limit);
}

/** Pages read together while the brands page fills in the rest of the list. */
export const PAGES_PER_WAVE = 6;

/**
 * Every page after the first, as the brands page needs them: `PAGES_PER_WAVE`
 * pages at a time from `startPage` (the first page's `next` cursor), until a
 * page says it is the last (`next: null`), a whole wave comes back empty, or
 * `maxPages` were read. A failed page is tried once more, then skipped, so one
 * hiccup never hides the brands after it. The engine's own directory reads
 * the list the same way.
 */
export async function collectRest<B extends BrandLike>(
  fetchPage: (page: number) => Promise<BrandsPage<B>>,
  startPage: number,
  maxPages = 120
): Promise<B[]> {
  if (startPage <= 0) return [];
  const read = (p: number) => fetchPage(p).catch(() => fetchPage(p));
  const out: B[] = [];
  for (let from = startPage; from < startPage + maxPages; from += PAGES_PER_WAVE) {
    const settled = await Promise.allSettled(
      Array.from({ length: PAGES_PER_WAVE }, (_, i) => read(from + i))
    );
    const pages = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    for (const p of pages) out.push(...p.items);
    const last = pages.length === 0 || pages.some((p) => !p.next || !p.items.length);
    if (last) break;
  }
  return uniqueBrands(out);
}
