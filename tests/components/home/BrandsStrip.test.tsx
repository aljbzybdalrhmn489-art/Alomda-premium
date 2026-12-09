import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { Brands, autoplayInterval, brandLimit, brandRefId } from '../../../app/components/home/Brands';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fallback?: string) => fallback ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings: { is_more_button_enabled: true } } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({
  getCdnImageUrl: (url: string) => url,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className, preload: _p, ...rest }: { to: string; children?: React.ReactNode; className?: string; preload?: boolean }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/api/brands', () => ({
  brand: {
    list: vi.fn(),
    queries: { detail: (id: string) => ({ queryKey: ['brands', 'detail', id] }) },
  },
}));
// What the brands API answers, by id; `undefined` = failed. `pendingIds` still loading.
let api: Record<string, unknown> = {};
let pendingIds: string[] = [];
// The store-wide list (no brand picked): `undefined` = still loading.
let storeList: unknown[] | undefined;
const asked: string[][] = [];
const storeQueries: { queryKey: unknown[]; enabled: boolean }[] = [];
vi.mock('@tanstack/react-query', () => ({
  useQueries: ({ queries }: { queries: { queryKey: string[] }[] }) => {
    asked.push(queries.map((q) => q.queryKey[2]));
    return queries.map((q) => ({ data: api[q.queryKey[2]], isPending: pendingIds.includes(q.queryKey[2]) }));
  },
  useQuery: (o: { queryKey: unknown[]; enabled: boolean }) => {
    storeQueries.push(o);
    return { data: o.enabled ? storeList : undefined, isPending: o.enabled ? storeList === undefined : true };
  },
}));

const full = (id: number, name: string, logo = `${name}.png`) => ({ id, name, url: `https://s.sa/${name}/brand-${id}`, logo });

describe('Brands strip display', () => {
  beforeEach(() => {
    api = {};
    pendingIds = [];
    storeList = undefined;
    asked.length = 0;
    storeQueries.length = 0;
  });

  it('keeps the grid by default', () => {
    const { container } = render(<Brands data={{ brands: [full(1, 'a')] as never }} />);
    expect(container.querySelector('.rk2-brands')).toBeNull();
    expect(container.querySelector('.brand-item')).not.toBeNull();
  });

  it("shows the picked brands as logo cards opening the brand's page, without reading the store list", () => {
    const { container } = render(
      <Brands data={{ title: 'Brands', subtitle: 'Shop by brand', display: 'strip', brands: [full(1, 'a'), full(2, 'b')] as never }} />
    );
    const tiles = container.querySelectorAll('.rk2-brand-tile');
    expect(tiles).toHaveLength(2);
    expect(tiles[0].getAttribute('href')).toBe('/brands/1');
    expect(tiles[0].querySelector('img')?.getAttribute('alt')).toBe('a');
    expect(container.querySelector('.rk2-heading__title')?.textContent).toBe('Brands');
    expect(container.querySelector('.rk2-brands__subtitle')?.textContent).toBe('Shop by brand');
    expect(asked.at(-1)).toEqual([]);
    expect(storeQueries.at(-1)?.enabled).toBe(false);
  });

  it("with no brand picked, shows the store's own brands from Salla, up to the block's count", () => {
    storeList = [full(5, 'x'), full(6, 'y')];
    const { container } = render(<Brands data={{ display: 'strip', brands: [] as never, limit: 6 }} />);
    expect(storeQueries.at(-1)).toMatchObject({ enabled: true, queryKey: ['brands', 'home-strip', 6] });
    expect([...container.querySelectorAll('.rk2-brand-tile')].map((a) => a.getAttribute('aria-label'))).toEqual(['x', 'y']);
  });

  it('keeps its place with placeholder cards while the brands load, then hides if the store has none', () => {
    const loading = render(<Brands data={{ display: 'strip', brands: [] as never }} />).container;
    expect(loading.querySelectorAll('.rk2-brand-tile--skeleton')).toHaveLength(6);
    expect(loading.querySelector('.rk2-brands__list')?.getAttribute('aria-busy')).toBe('true');
    storeList = [];
    expect(render(<Brands data={{ display: 'strip', brands: [] as never }} />).container.innerHTML).toBe('');
  });

  it("reads a bare editor selection from Salla's brands API and leaves out what it cannot read", () => {
    api = { '7': full(7, 'seven') };
    const { container } = render(
      <Brands
        data={{
          display: [{ value: 'strip' }],
          brands: [{ label: 'seven', value: 7 }, { label: 'gone', value: 8 }] as never,
        }}
      />
    );
    expect(asked.at(-1)).toEqual(['7', '8']);
    const tiles = container.querySelectorAll('.rk2-brand-tile');
    expect(tiles).toHaveLength(1);
    expect(tiles[0].getAttribute('href')).toBe('/brands/7');
  });

  it('shows the name in place of a missing logo', () => {
    const { container } = render(<Brands data={{ display: 'strip', brands: [full(3, 'NoLogo', '')] as never }} />);
    expect(container.querySelector('.rk2-brand-tile img')).toBeNull();
    expect(container.querySelector('.rk2-brand-tile__name')?.textContent).toBe('NoLogo');
  });

  it('links to the brands page unless the merchant turns the button off', () => {
    const on = render(<Brands data={{ display: 'strip', brands: [full(1, 'a')] as never }} />).container;
    expect(on.querySelector('.rk2-brands__all')?.getAttribute('href')).toBe('/brands');
    const off = render(<Brands data={{ display: 'strip', show_all_button: false, brands: [full(1, 'a')] as never }} />).container;
    expect(off.querySelector('.rk2-brands__all')).toBeNull();
  });

  it('reads the block settings safely', () => {
    expect(autoplayInterval(undefined)).toBe(4500);
    expect(autoplayInterval([{ value: 'normal' }])).toBe(3000);
    expect(autoplayInterval('off')).toBe(0);
    expect(brandLimit(undefined)).toBe(12);
    expect(brandLimit('2')).toBe(4);
    expect(brandLimit(100)).toBe(40);
    expect(brandLimit(18)).toBe(18);
  });

  it('reads the id from either shape', () => {
    expect(brandRefId({ id: 3 })).toBe('3');
    expect(brandRefId({ value: 4 })).toBe('4');
  });
});
