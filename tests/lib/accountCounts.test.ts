import { describe, it, expect, vi } from 'vitest';
import {
  countLabel,
  countPages,
  MAX_COUNT_PAGES,
  nextListPosition,
  walletAvailable,
} from '../../app/lib/accountCounts';
import { loginArtCss } from '../../app/lib/loginArt';

describe('countPages', () => {
  it('adds the items of every page until the list ends', async () => {
    const pages: Record<string, { items: number[]; next: string | null }> = {
      start: { items: [1, 2, 3], next: 'b' },
      b: { items: [4, 5], next: null },
    };
    const fetch = vi.fn(async (c: string | undefined) => pages[c ?? 'start']);
    expect(await countPages(fetch)).toEqual({ count: 5, more: false });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('stops after the page limit and says the count is a floor', async () => {
    const fetch = vi.fn(async () => ({ items: [1, 2], next: 'again' }));
    expect(await countPages(fetch)).toEqual({ count: 2 * MAX_COUNT_PAGES, more: true });
    expect(fetch).toHaveBeenCalledTimes(MAX_COUNT_PAGES);
  });

  it('an empty list counts zero', async () => {
    expect(await countPages(async () => ({ items: [], next: null }))).toEqual({ count: 0, more: false });
  });

  it('a failed page fails the count (no number is shown, never a guess)', async () => {
    await expect(countPages(async () => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  });
});

describe('countLabel', () => {
  it('marks a floor with +', () => {
    expect(countLabel({ count: 7, more: false })).toBe('7');
    expect(countLabel({ count: 150, more: true })).toBe('150+');
    expect(countLabel({ count: 12, more: false }, (n) => `#${n}`)).toBe('#12');
  });
});

describe('nextListPosition', () => {
  it('reads a page number or a cursor from the next link', () => {
    expect(nextListPosition(null)).toBeNull();
    expect(nextListPosition('')).toBeNull();
    expect(nextListPosition('https://x/products?source=wishlist&page=3')).toEqual({ page: 3 });
    expect(nextListPosition('https://x/products?cursor=ab%3D')).toEqual({ cursor: 'ab=' });
  });
});

describe('walletAvailable', () => {
  it("follows Salla's user menu: the page flag or the store feature", () => {
    expect(walletAvailable(undefined, true)).toBe(true);
    expect(walletAvailable(['customer-wallet'], undefined)).toBe(true);
    expect(walletAvailable(['salla-account'], false)).toBe(false);
    expect(walletAvailable(undefined, undefined)).toBe(false);
  });
});

describe('loginArtCss', () => {
  it('uses an image URL from the setting', () => {
    expect(loginArtCss('https://cdn.salla.sa/a/b.png')).toBe(
      '.theme-rukn salla-modal.s-login-modal{--rk2-login-art:url("https://cdn.salla.sa/a/b.png")}'
    );
  });

  it('ignores an empty or unsafe value (keeps the built-in drawing)', () => {
    expect(loginArtCss(null)).toBeNull();
    expect(loginArtCss('')).toBeNull();
    expect(loginArtCss('javascript:alert(1)')).toBeNull();
    expect(loginArtCss('https://x/a.png");}body{color:red')).toBeNull();
    expect(loginArtCss('https://x/</style><script>')).toBeNull();
  });
});
