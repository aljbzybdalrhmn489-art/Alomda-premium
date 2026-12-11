import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import { RuknHero } from '../../../app/components/home/rukn/RuknHero';
import { RuknFeatures } from '../../../app/components/home/rukn/RuknFeatures';
import {
  RuknCategories,
  pickCategories,
} from '../../../app/components/home/rukn/RuknCategories';
import { RuknPromoBanner } from '../../../app/components/home/rukn/RuknPromoBanner';
import { RuknOffers } from '../../../app/components/home/rukn/RuknOffers';
import { discountPercent, DiscountBadge } from '../../../app/components/product/DiscountBadge';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
}));

vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({
  getCdnImageUrl: (src?: string) => src,
  getCdnImageSrcSet: () => undefined,
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: { queries: { list: () => ({ queryKey: ['categories'] }) } },
}));

const queryState: { data?: Category[]; isPending: boolean; isError: boolean } = {
  isPending: false,
  isError: false,
};
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => queryState,
}));

const sliderProps = vi.fn();
vi.mock('../../../app/components/home/ProductsSlider', () => ({
  ProductsSlider: (props: unknown) => {
    sliderProps(props);
    return <div data-testid="slider" />;
  },
}));

const cat = (id: number, name: string, extra: Partial<Category> = {}): Category => ({
  id: `h${id}`,
  id_: id,
  name,
  url: `https://store.test/c${id}`,
  ...extra,
});

const tree: Category[] = [
  cat(1, 'Perfume', { image: 'p.jpg', sub_categories: [cat(11, 'Oud')] }),
  cat(2, 'Skin care', { image: 's.jpg' }),
  cat(3, 'Makeup', { icon: 'sicon-star' }),
];

describe('pickCategories', () => {
  it('keeps the store order of the top-level categories', () => {
    expect(pickCategories(tree, 'all', []).map((c) => c.name)).toEqual([
      'Perfume',
      'Skin care',
      'Makeup',
    ]);
  });

  it('uses the picked order, finds sub-categories and both id forms', () => {
    expect(pickCategories(tree, 'selected', ['3', 'h11', '1']).map((c) => c.name)).toEqual([
      'Makeup',
      'Oud',
      'Perfume',
    ]);
  });

  it('drops the built-in links Salla lists beside categories (offers, brands, blog)', () => {
    const withLinks = [
      ...tree,
      { id: 'offers', name: 'Offers', url: 'https://store.test/offers' },
      { id: 'blog', name: 'Blog', url: 'https://store.test/blog' },
    ] as Category[];
    expect(pickCategories(withLinks, 'all', []).map((c) => c.name)).toEqual([
      'Perfume',
      'Skin care',
      'Makeup',
    ]);
  });

  it('applies the limit and handles a missing list', () => {
    expect(pickCategories(tree, 'all', [], 2)).toHaveLength(2);
    expect(pickCategories(undefined, 'all', [])).toEqual([]);
  });
});

describe('RuknCategories', () => {
  beforeEach(() => {
    queryState.data = tree;
    queryState.isPending = false;
    queryState.isError = false;
  });

  it('renders the store categories with their own names, images and links', () => {
    const { container } = render(
      <RuknCategories data={{ title: 'Shop by category', show_all_tile: false }} />
    );
    const links = [...container.querySelectorAll('a.rk2-cats__link')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      'https://store.test/c1',
      'https://store.test/c2',
      'https://store.test/c3',
    ]);
    expect(links.map((a) => a.textContent)).toEqual(['Perfume', 'Skin care', 'Makeup']);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('p.jpg');
    // No image: the category icon, never a stock photo.
    expect(container.querySelector('.rk2-cats__icon.sicon-star')).not.toBeNull();
  });

  it('is one row that can be dragged sideways with the mouse; the click ending a drag opens nothing', () => {
    const { container } = render(<RuknCategories data={{}} />);
    const list = container.querySelector('ul.rk2-cats__list') as HTMLElement;
    fireEvent.pointerDown(list, { pointerType: 'mouse', button: 0, clientX: 300 });
    fireEvent.pointerMove(list, { clientX: 180 });
    expect(list.classList.contains('is-dragging')).toBe(true);
    fireEvent.pointerUp(list, { clientX: 180 });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    (list.querySelector('a') as HTMLElement).dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    // Touch keeps the browser's own swipe.
    fireEvent.pointerDown(list, { pointerType: 'touch', button: 0, clientX: 300 });
    fireEvent.pointerMove(list, { clientX: 100 });
    expect(list.classList.contains('is-dragging')).toBe(false);
  });

  it('leads with an "all categories" tile by default, and hides when switched off', () => {
    const { container, rerender } = render(<RuknCategories data={{}} />);
    const first = container.querySelector('.rk2-cats__item');
    expect(first?.classList.contains('rk2-cats__item--all')).toBe(true);
    expect(first?.querySelector('a')?.getAttribute('href')).toBe('/categories');
    expect(first?.textContent).toBe('All categories');

    rerender(<RuknCategories data={{ enabled: false }} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows skeleton tiles while loading and nothing when the store has none', () => {
    queryState.isPending = true;
    queryState.data = undefined;
    const loading = render(<RuknCategories data={{}} />);
    expect(loading.container.querySelectorAll('.rk2-cats__item--skeleton')).toHaveLength(6);
    loading.unmount();

    queryState.isPending = false;
    queryState.data = [];
    const { container } = render(<RuknCategories data={{ title: 'X' }} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('RuknHero', () => {
  it('renders nothing without slides', () => {
    const { container } = render(<RuknHero data={{ slides: [] }} />);
    expect(container.innerHTML).toBe('');
  });

  it('reads both row key forms and renders texts, button and dots', () => {
    const { container } = render(
      <RuknHero
        data={{
          position: 1,
          slides: [
            { image: 'a.jpg', title: 'One', subtitle: 'Lead', button_text: 'Shop', button_url: '/p' },
            { 'slides.image': 'b.jpg', 'slides.title': 'Two' },
            { 'slides.subtitle': 'orphan line' },
          ],
        }}
      />
    );
    expect([...container.querySelectorAll('h2')].map((h) => h.textContent)).toEqual(['One', 'Two']);
    expect(container.querySelector('a.rk2-btn')?.getAttribute('href')).toBe('/p');
    expect(container.querySelectorAll('.rk2-hero__dot')).toHaveLength(2);
    expect(container.querySelector('img')?.getAttribute('loading')).toBe('eager');
  });
});

describe('RuknFeatures', () => {
  it('ships no default claims: renders only what the merchant typed', () => {
    expect(render(<RuknFeatures data={{}} />).container.innerHTML).toBe('');
    const { container } = render(
      <RuknFeatures data={{ items: [{ icon: 'delivery', title: 'Fast', text: 'Everywhere' }] }} />
    );
    expect(container.textContent).toBe('FastEverywhere');
    expect(container.textContent).not.toContain('100%');
  });
});

describe('RuknPromoBanner', () => {
  it('renders nothing when empty and the merchant content otherwise', () => {
    expect(render(<RuknPromoBanner data={{}} />).container.innerHTML).toBe('');
    const { container } = render(
      <RuknPromoBanner
        data={{ title: 'Gifts', image: 'g.jpg', button_text: 'Discover', button_url: { url: '/g' } }}
      />
    );
    expect(container.querySelector('h2')?.textContent).toBe('Gifts');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/g');
  });
});

describe('RuknOffers', () => {
  beforeEach(() => sliderProps.mockClear());

  it('defaults to the store offers source with real discount badges and the offers page link', () => {
    const { container } = render(<RuknOffers data={{ title: 'Latest offers', limit: 6 }} />);
    expect(sliderProps).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ products: { source: 'offers', source_value: null }, limit: 6 }),
        discountBadge: true,
      })
    );
    expect(container.querySelector('a.rk2-heading__link')?.getAttribute('href')).toBe('/offers');
  });

  it('passes picked categories and hides when nothing is picked', () => {
    render(<RuknOffers data={{ source: 'category', category: [{ value: '42' }] }} />);
    expect(sliderProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ products: { source: 'categories', source_value: [42] } }),
      })
    );
    const empty = render(<RuknOffers data={{ source: 'selected', products: [] }} />);
    expect(empty.container.innerHTML).toBe('');
  });
});

describe('discountPercent / DiscountBadge', () => {
  it('computes the percentage from the real prices', () => {
    expect(discountPercent({ is_on_sale: true, regular_price: 200, sale_price: 160, price: 160 })).toBe(20);
    expect(discountPercent({ is_on_sale: true, regular_price: 100, sale_price: null, price: '85' })).toBe(15);
    // Never rounded up to an overstated figure.
    expect(discountPercent({ is_on_sale: true, regular_price: 1380, sale_price: 3.45 })).toBe(99);
  });

  it('returns null when not on sale or the prices are not a reduction', () => {
    expect(discountPercent({ is_on_sale: false, regular_price: 200, sale_price: 100 })).toBeNull();
    expect(discountPercent({ is_on_sale: true, regular_price: 100, sale_price: 100 })).toBeNull();
    expect(discountPercent({ is_on_sale: true, regular_price: 0, sale_price: 10 })).toBeNull();
  });

  it('renders the badge only for a discounted product', () => {
    const on = render(<DiscountBadge product={{ is_on_sale: true, regular_price: 100, sale_price: 87 }} />);
    expect(on.container.textContent).toBe('-13%');
    const off = render(<DiscountBadge product={{ is_on_sale: false, regular_price: 100 }} />);
    expect(off.container.innerHTML).toBe('');
  });
});
