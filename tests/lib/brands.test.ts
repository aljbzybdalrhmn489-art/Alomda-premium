import { describe, it, expect, vi } from 'vitest';
import {
  brandHref,
  brandLetters,
  brandMatches,
  collectBrands,
  collectRest,
  cursorPage,
  foldText,
  uniqueBrands,
  type BrandLike,
} from '../../app/lib/brands';

const b = (id: number, name = `brand ${id}`, extra: Partial<BrandLike> = {}): BrandLike => ({ id, name, logo: `${id}.png`, ...extra });

/** A fake Salla brands API: `total` brands, `per` a page, `page` 0 = first page (no `page` query). */
function fakeApi(total: number, per: number, opts: { fail?: number[]; overlap?: boolean } = {}) {
  const calls: number[] = [];
  const failed = new Set<number>();
  const fetchPage = vi.fn(async (page: number) => {
    const n = page || 1;
    calls.push(n);
    if (opts.fail?.includes(n) && !failed.has(n)) {
      failed.add(n);
      throw new Error('hiccup');
    }
    const start = (n - 1) * per - (opts.overlap && n > 1 ? 1 : 0);
    const items = Array.from({ length: Math.max(0, Math.min(per, total - start)) }, (_, i) => b(start + i + 1));
    const last = n * per >= total;
    return { items, next: last ? null : `https://api.salla.dev/store/v1/brands?page=${n + 1}` };
  });
  return { fetchPage, calls };
}

describe('brands helpers', () => {
  it("links a brand to the theme's brand page", () => {
    expect(brandHref(b(42))).toBe('/brands/42');
    expect(brandHref({ id: 'abc', name: 'x', url: 'https://s.sa/x/brand-9' })).toBe('https://s.sa/x/brand-9');
  });

  it('reads the page number from a Salla cursor', () => {
    expect(cursorPage('https://api.salla.dev/store/v1/brands?page=3')).toBe(3);
    expect(cursorPage(null)).toBe(0);
  });

  it('keeps each brand once, in its first place', () => {
    expect(uniqueBrands([b(1), b(2), b(1), b(3)]).map((x) => x.id)).toEqual([1, 2, 3]);
  });

  it('searches names forgivingly, in Arabic and Latin', () => {
    expect(foldText('لوريـال')).toBe('لوريال');
    expect(brandMatches(b(1, 'أورجانيك'), 'اورج')).toBe(true);
    expect(brandMatches(b(1, 'مكتبة'), 'مكتبه')).toBe(true);
    expect(brandMatches(b(1, 'Nivea'), 'niv')).toBe(true);
    expect(brandMatches(b(1, 'هاي', { metadata: { title: 'HAY' } }), 'hay')).toBe(true);
    expect(brandMatches(b(1, 'Nivea'), 'zz')).toBe(false);
    expect(brandMatches(b(1, 'Nivea'), '  ')).toBe(true);
  });

  it("lists the brands' first letters in the page language", () => {
    const list = [b(1, 'ه', { ar_char: 'ه', en_char: 'H' }), b(2, 'ف', { ar_char: 'ف', en_char: 'F' }), b(3, 'x', { ar_char: 'ف', en_char: 'F' }), b(4, '?')];
    expect(brandLetters(list, 'en')).toEqual(['F', 'H', '#']);
    expect(brandLetters(list, 'ar')).toEqual(['ف', 'ه', '#']);
  });
});

describe('reading every page of brands', () => {
  it('the home strip follows the cursor and stops at its count', async () => {
    const api = fakeApi(100, 15);
    const got = await collectBrands(api.fetchPage, 20);
    expect(got).toHaveLength(20);
    expect(api.calls).toEqual([1, 2]);
  });

  it('the home strip reads to the last page when the store has fewer brands', async () => {
    const api = fakeApi(7, 3);
    const got = await collectBrands(api.fetchPage, 12);
    expect(got.map((x) => x.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(api.calls).toEqual([1, 2, 3]);
  });

  it('the brands page reads every page after the first, none twice and none lost', async () => {
    const api = fakeApi(500, 15);
    const first = (await api.fetchPage(0)).items;
    const rest = await collectRest(api.fetchPage, 2);
    const all = uniqueBrands([...first, ...rest]);
    expect(all).toHaveLength(500);
    expect(new Set(all.map((x) => x.id)).size).toBe(500);
    expect(all.at(-1)?.id).toBe(500);
  });

  it('drops the copies of pages that overlap', async () => {
    const api = fakeApi(40, 10, { overlap: true });
    const first = (await api.fetchPage(0)).items;
    const all = uniqueBrands([...first, ...(await collectRest(api.fetchPage, 2))]);
    expect(all.map((x) => x.id)).toEqual(Array.from({ length: all.length }, (_, i) => i + 1));
  });

  it('tries a failed page again instead of losing its brands', async () => {
    const api = fakeApi(60, 10, { fail: [3] });
    const first = (await api.fetchPage(0)).items;
    const all = uniqueBrands([...first, ...(await collectRest(api.fetchPage, 2))]);
    expect(all).toHaveLength(60);
  });

  it('reads nothing more when the first page was the last', async () => {
    const api = fakeApi(3, 15);
    expect(await collectRest(api.fetchPage, 0)).toEqual([]);
    expect(api.calls).toEqual([]);
  });
});
