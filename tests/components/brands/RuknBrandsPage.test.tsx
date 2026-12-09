import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, act } from '@testing-library/react';
import { RuknBrandsPage, BRANDS_PAGE_SIZE } from '../../../app/components/brands/RuknBrandsPage';

let rest: unknown[] | undefined;
const restQueries: { queryKey: unknown[]; enabled: boolean }[] = [];

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_k: string, fallback?: string) => fallback ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings: {} } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ name }: { name: string }) => <i data-slot={name} />,
}));
vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({ getCdnImageUrl: (u: string) => u }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className, preload: _p, ...rest }: { to: string; children?: React.ReactNode; className?: string; preload?: boolean }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
  Breadcrumb: () => <nav data-testid="breadcrumb" />,
  NoContent: ({ message }: { message: string }) => <p data-testid="no-content">{message}</p>,
}));
vi.mock('@salla.sa/twilight-theme-engine/api/brands', () => ({ brand: { list: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: (o: { queryKey: unknown[]; enabled: boolean }) => {
    restQueries.push(o);
    return { data: o.enabled ? rest : undefined, isPending: o.enabled && rest === undefined };
  },
}));

const brand = (id: number, name: string, ar = name.charAt(0)) => ({
  id, name, url: `https://s.sa/${id}`, logo: `${id}.png`, label: name, description: '', status: true, ar_char: ar, en_char: 'A',
});
const page = { title: 'العلامات التجارية' } as never;
const cards = (c: HTMLElement) => [...c.querySelectorAll('.rk2-brandspage__grid .rk2-brand-tile')].map((a) => a.getAttribute('aria-label'));

beforeEach(() => {
  rest = undefined;
  restQueries.length = 0;
});

describe('Rukn brands page', () => {
  it("shows the store's brands, each opening its own page, with the engine's hook slots", () => {
    const { container } = render(<RuknBrandsPage page={page} brands={[brand(1, 'هاي'), brand(2, 'فيترا')]} pagination={{ next: null } as never} />);
    expect(container.querySelector('h1')?.textContent).toBe('العلامات التجارية');
    expect(cards(container)).toEqual(['هاي', 'فيترا']);
    expect(container.querySelector('.rk2-brand-tile')?.getAttribute('href')).toBe('/brands/1');
    expect(container.querySelector('[data-slot="brands:index.items.start"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="brands:index.items.end"]')).not.toBeNull();
    expect(restQueries.at(-1)?.enabled).toBe(false);
  });

  it('adds the rest of the pages to the first one, once each', () => {
    rest = [brand(2, 'فيترا'), brand(3, 'جوسف')];
    const { container } = render(
      <RuknBrandsPage page={page} brands={[brand(1, 'هاي'), brand(2, 'فيترا')]} pagination={{ next: 'https://api.salla.dev/store/v1/brands?page=2' } as never} />
    );
    expect(restQueries.at(-1)).toMatchObject({ enabled: true, queryKey: ['brands', 'directory-rest', 'ar', 2] });
    expect(cards(container)).toEqual(['هاي', 'فيترا', 'جوسف']);
  });

  it('says the rest is still loading', () => {
    render(<RuknBrandsPage page={page} brands={[brand(1, 'هاي')]} pagination={{ next: '?page=2' } as never} />);
    expect(screen.getByText(/Loading the rest/)).toBeTruthy();
  });

  it('finds a brand by name, and says so when none matches', async () => {
    const { container } = render(<RuknBrandsPage page={page} brands={[brand(1, 'هاي'), brand(2, 'فيترا'), brand(3, 'جوسف')]} />);
    const input = container.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => fireEvent.change(input, { target: { value: 'فيت' } }));
    expect(cards(container)).toEqual(['فيترا']);
    await act(async () => fireEvent.change(input, { target: { value: 'zzz' } }));
    expect(cards(container)).toEqual([]);
    expect(screen.getByText('No brand matches your search')).toBeTruthy();
  });

  it('filters by first letter and back to all', () => {
    const { container } = render(<RuknBrandsPage page={page} brands={[brand(1, 'هاي'), brand(2, 'فيترا'), brand(3, 'فلورا')]} />);
    const chip = [...container.querySelectorAll('.rk2-brandspage__chip')].find((c) => c.textContent === 'ف') as HTMLElement;
    fireEvent.click(chip);
    expect(cards(container)).toEqual(['فيترا', 'فلورا']);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(container.querySelector('.rk2-brandspage__chip--all') as HTMLElement);
    expect(cards(container)).toHaveLength(3);
  });

  it('shows many brands a page at a time, with "show more"', () => {
    const many = Array.from({ length: 60 }, (_, i) => brand(i + 1, `brand ${i + 1}`));
    const { container } = render(<RuknBrandsPage page={page} brands={many} />);
    expect(cards(container)).toHaveLength(BRANDS_PAGE_SIZE);
    fireEvent.click(container.querySelector('.rk2-brandspage__more-btn') as HTMLElement);
    expect(cards(container)).toHaveLength(BRANDS_PAGE_SIZE * 2);
    fireEvent.click(container.querySelector('.rk2-brandspage__more-btn') as HTMLElement);
    expect(cards(container)).toHaveLength(60);
    expect(container.querySelector('.rk2-brandspage__more-btn')).toBeNull();
    expect(new Set(cards(container)).size).toBe(60);
  });

  it('copes with a brand without a logo, and with a store without brands', () => {
    const { container } = render(<RuknBrandsPage page={page} brands={[{ ...brand(1, 'بلا شعار'), logo: '' }]} />);
    expect(container.querySelector('.rk2-brand-tile__name')?.textContent).toBe('بلا شعار');
    render(<RuknBrandsPage page={page} brands={[]} />);
    expect(screen.getByTestId('no-content')).toBeTruthy();
  });
});
