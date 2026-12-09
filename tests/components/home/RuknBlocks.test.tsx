import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { readSlides, slideInterval } from '../../../app/components/home/rukn/RuknHero';
import { RuknPromoCards, readCards } from '../../../app/components/home/rukn/RuknPromoCards';
import {
  RuknPromoBanner,
  campaignSource,
  promoTone,
} from '../../../app/components/home/rukn/RuknPromoBanner';
import { RuknCampaigns, campaignRows } from '../../../app/components/home/rukn/RuknCampaigns';
import { entityId, ids } from '../../../app/components/home/rukn/fields';
import { RuknOffers } from '../../../app/components/home/rukn/RuknOffers';
import { RuknSearch } from '../../../app/components/home/rukn/RuknSearch';
import { RuknFlashDiscount } from '../../../app/components/home/rukn/RuknFlashDiscount';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key, locale: 'en' }),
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
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { queries: { list: (args: unknown) => ({ queryKey: ['products', args] }) } },
}));
vi.mock('@salla.sa/twilight-components-react/count-down', () => ({
  SallaCountDown: ({ date }: { date: string }) => <span data-testid="countdown">{date}</span>,
}));
vi.mock('../../../app/components/common', () => ({
  ScrollCarousel: ({ children }: { children: React.ReactNode }) => <div data-testid="row">{children}</div>,
}));
vi.mock('../../../app/components/product', () => ({
  ProductCard: ({ product }: { product: { name: string } }) => <div data-testid="card">{product.name}</div>,
}));
vi.mock('../../../app/components/product/DiscountBadge', () => ({ DiscountBadge: () => null }));

const queryState: { data?: { items: unknown[] }; isSuccess: boolean } = { isSuccess: true };
vi.mock('@tanstack/react-query', () => ({ useQuery: () => queryState }));
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: { queries: { list: () => ({ queryKey: ['categories'] }) } },
}));
// RuknSearch's delivery bar reads the store (no delivery picker here).
vi.mock('../../../app/hooks/useRuknChrome', () => ({ useRuknChrome: () => ({ header: false, bar: false }) }));
vi.mock('../../../app/hooks/useDeliveryLocation', () => ({
  useDeliveryLocation: () => ({ enabled: false, showEntry: false, text: '', open: () => {} }),
}));

const sliderProps = vi.fn();
vi.mock('../../../app/components/home/ProductsSlider', () => ({
  ProductsSlider: (props: unknown) => {
    sliderProps(props);
    return <div data-testid="slider" />;
  },
}));

describe('RuknHero settings', () => {
  it('drops switched-off and empty slides, keeps the merchant order', () => {
    const slides = readSlides([
      { 'slides.enabled': true, 'slides.title': 'A', 'slides.image': 'a.jpg' },
      { 'slides.enabled': false, 'slides.title': 'Hidden', 'slides.image': 'h.jpg' },
      { title: 'B', image: 'b.jpg', mobile_image: 'b-m.jpg' },
      { 'slides.enabled': true },
    ]);
    expect(slides.map((s) => s.title)).toEqual(['A', 'B']);
    expect(slides[1].mobileImage).toBe('b-m.jpg');
  });

  it('clamps the slide time to 3–15 s, 5 s by default', () => {
    expect(slideInterval(undefined)).toBe(5000);
    expect(slideInterval('7')).toBe(7000);
    expect(slideInterval(1)).toBe(3000);
    expect(slideInterval(99)).toBe(15000);
  });
});

describe('RuknPromoCards', () => {
  const card = (title: string, extra: Record<string, unknown> = {}) => ({
    'cards.enabled': true,
    'cards.title': title,
    'cards.image': `${title}.jpg`,
    'cards.button_text': 'Shop',
    'cards.button_url': '/gifts',
    ...extra,
  });

  it('reads the cards in order, without hidden or empty ones', () => {
    const cards = readCards([card('Gifts', { 'cards.tone': 'blush' }), card('Off', { 'cards.enabled': false }), {}]);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ title: 'Gifts', tone: 'blush', buttonUrl: '/gifts' });
  });

  it('renders every card with its own colour, text and link', () => {
    const { container } = render(
      <RuknPromoCards data={{ cards: [card('Gifts'), card('Skin care', { 'cards.tone': 'ivory' })] }} />
    );
    const panels = [...container.querySelectorAll('.rk2-promo')];
    expect(panels.map((p) => p.querySelector('.rk2-promo__title')?.textContent)).toEqual(['Gifts', 'Skin care']);
    expect(panels[1].classList.contains('rk2-promo--ivory')).toBe(true);
    expect(container.querySelector('.rk2-promo-cards--2')).not.toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/gifts');
  });

  it('stacks on one column and hides when switched off', () => {
    const { container, rerender } = render(<RuknPromoCards data={{ cards: [card('A')], columns: '1' }} />);
    expect(container.querySelector('.rk2-promo-cards--stacked')).not.toBeNull();
    rerender(<RuknPromoCards data={{ cards: [card('A')], enabled: false }} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('RuknPromoBanner options', () => {
  it('uses the chosen colour, a phone photo source and the enable switch', () => {
    expect(promoTone('blush')).toBe('blush');
    expect(promoTone('navy')).toBe('royal');
    const { container, rerender } = render(
      <RuknPromoBanner data={{ title: 'Sale', image: 'd.jpg', mobile_image: 'm.jpg', style: 'ivory' }} />
    );
    expect(container.querySelector('.rk2-promo--ivory')).not.toBeNull();
    const source = container.querySelector('source');
    expect(source?.getAttribute('media')).toBe('(max-width: 767px)');
    // Not on Salla's CDN: the photo itself, never an empty source.
    expect(source?.getAttribute('srcset')).toBe('m.jpg');
    rerender(<RuknPromoBanner data={{ title: 'Sale', enabled: false }} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('RuknPromoBanner campaign', () => {
  beforeEach(() => sliderProps.mockClear());
  const base = { title: 'Winter', image: 'w.jpg', eyebrow: 'Care', button_url: '/offers' };
  const lastSlider = () =>
    sliderProps.mock.calls.at(-1)?.[0] as { data: { products: { source: string; source_value: number[] | null }; limit: unknown } };

  it('reads only the offered product sources', () => {
    expect(campaignSource('category')).toBe('category');
    expect(campaignSource([{ value: 'best_sellers' }])).toBe('best_sellers');
    expect(campaignSource('none')).toBeNull();
    expect(campaignSource('everything')).toBeNull();
    expect(campaignSource(undefined)).toBeNull();
  });

  it('is a banner alone by default (no product request), with its small line', () => {
    const { container } = render(<RuknPromoBanner data={base} />);
    expect(container.querySelector('.rk2-campaign')).toBeNull();
    expect(container.querySelector('.rk2-promo__eyebrow')?.textContent).toBe('Care');
    expect(sliderProps).not.toHaveBeenCalled();
  });

  it("shows the picked category's real products under the banner, lifted over it", () => {
    const { container } = render(
      <RuknPromoBanner
        data={{
          ...base,
          products_source: [{ value: 'category' }],
          products_category: [{ label: 'Skin', value: 77 }],
          products_limit: 6,
        }}
      />
    );
    expect(container.querySelector('.rk2-campaign--overlap')).not.toBeNull();
    expect(container.querySelector('.rk2-promo--lifted')).not.toBeNull();
    expect(lastSlider().data.products).toEqual({ source: 'categories', source_value: [77] });
    expect(lastSlider().data.limit).toBe(6);
    // Lifted over the photo: no row heading or "view all" on top of it.
    expect(container.querySelector('.rk2-heading')).toBeNull();
  });

  it('asks for nothing until a category is picked', () => {
    render(<RuknPromoBanner data={{ ...base, products_source: 'category', products_category: [] }} />);
    expect(sliderProps).not.toHaveBeenCalled();
  });

  it('puts a titled row with the campaign link under the banner when not lifted', () => {
    const { container } = render(
      <RuknPromoBanner
        data={{ ...base, products_source: 'offers', products_title: 'Campaign picks', products_overlap: false }}
      />
    );
    expect(container.querySelector('.rk2-campaign--overlap')).toBeNull();
    expect(lastSlider().data.products.source).toBe('offers');
    expect(container.querySelector('.rk2-heading__title')?.textContent).toBe('Campaign picks');
    expect(container.querySelector('.rk2-heading a')?.getAttribute('href')).toBe('/offers');
  });

  it('hides the whole campaign, products included, when switched off', () => {
    const { container } = render(
      <RuknPromoBanner data={{ ...base, enabled: false, products_source: 'offers' }} />
    );
    expect(container.innerHTML).toBe('');
    expect(sliderProps).not.toHaveBeenCalled();
  });
});

describe('picked store ids', () => {
  it("reads the numeric id the product API accepts, never the store record's short code", () => {
    expect(entityId({ label: 'Home', value: 600759148 })).toBe('600759148');
    expect(entityId({ id: 'VPnDXm', name: 'المنزل', url: 'https://s.sa/ar/المنزل/c600759148' })).toBe('600759148');
    expect(entityId({ id: 'Ab12', url: 'https://s.sa/ar/x/p1234/' })).toBe('1234');
    expect(entityId({ id: 'Ab12', url: 'https://s.sa/ar/brands/42?x=1' })).toBe('42');
    expect(entityId({ id: 77 })).toBe('77');
    expect(entityId('15')).toBe('15');
    expect(ids([{ id: 'q', url: '/a/c5' }, { value: 6 }, ''])).toEqual(['5', '6']);
  });
});

describe('RuknCampaigns (list of campaigns)', () => {
  beforeEach(() => sliderProps.mockClear());

  it('reads editor rows in both key shapes, keeps order, drops switched-off rows', () => {
    const list = campaignRows([
      { 'campaigns.title': 'A', 'campaigns.image': 'a.jpg', 'campaigns.tone': [{ value: 'blush' }] },
      { 'campaigns.enabled': false, 'campaigns.title': 'Hidden' },
      { title: 'B', image: 'b.jpg', products_source: 'category', category: [{ value: 5 }], limit: 4, overlap: false },
    ]);
    expect(list.map((c) => c.title)).toEqual(['A', 'B']);
    expect(list[0].style).toEqual([{ value: 'blush' }]);
    expect(list[1].products_category).toEqual([{ value: 5 }]);
    expect(list[1].products_limit).toBe(4);
    expect(list[1].products_overlap).toBe(false);
    expect(campaignRows(null)).toEqual([]);
  });

  it('draws each campaign with its own products, in order', () => {
    const { container } = render(
      <RuknCampaigns
        data={{
          campaigns: [
            { 'campaigns.title': 'Skin', 'campaigns.image': 's.jpg', 'campaigns.products_source': 'category', 'campaigns.category': [{ value: 11 }] },
            { 'campaigns.title': 'Gifts', 'campaigns.image': 'g.jpg' },
            { 'campaigns.title': 'Sale', 'campaigns.image': 'o.jpg', 'campaigns.products_source': 'offers' },
          ],
        }}
      />
    );
    expect([...container.querySelectorAll('.rk2-promo__title')].map((n) => n.textContent)).toEqual(['Skin', 'Gifts', 'Sale']);
    const sources = sliderProps.mock.calls.map((c) => (c[0] as { data: { products: { source: string } } }).data.products.source);
    expect(sources).toEqual(['categories', 'offers']);
  });

  it('renders nothing when switched off or empty', () => {
    const { container, rerender } = render(
      <RuknCampaigns data={{ enabled: false, campaigns: [{ title: 'A', image: 'a.jpg' }] }} />
    );
    expect(container.innerHTML).toBe('');
    rerender(<RuknCampaigns data={{ campaigns: [] }} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('RuknOffers options', () => {
  beforeEach(() => sliderProps.mockClear());

  it('passes the sort and a grid of the chosen columns', () => {
    render(<RuknOffers data={{ layout: 'grid', columns_mobile: 9, columns_desktop: 5, sort: 'bestSell' }} />);
    expect(sliderProps.mock.lastCall?.[0]).toMatchObject({
      sort: 'bestSell',
      grid: { mobile: 3, desktop: 5 },
      autoPlay: false,
    });
  });

  it('keeps the row (with optional autoplay) and the default sort by default', () => {
    render(<RuknOffers data={{ autoplay: true, sort: 'ourSuggest' }} />);
    const props = sliderProps.mock.lastCall?.[0];
    expect(props).toMatchObject({ autoPlay: true, grid: undefined, sort: undefined });
  });

  it('renders nothing when switched off', () => {
    const { container } = render(<RuknOffers data={{ enabled: false }} />);
    expect(container.innerHTML).toBe('');
    expect(sliderProps).not.toHaveBeenCalled();
  });
});

describe('RuknSearch', () => {
  it("shows the merchant's hint and opens Salla's search", () => {
    const dispatch = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { dispatch } };
    const { getByText } = render(<RuknSearch data={{ placeholder: 'Find a perfume' }} />);
    const button = getByText('Find a perfume').closest('button')!;
    expect(button.textContent).toBe('Find a perfume');
    fireEvent.click(button);
    expect(dispatch).toHaveBeenCalledWith('search::open');
  });
});

describe('RuknFlashDiscount', () => {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const item = (id: number, ends: string | null, onSale = true) => ({
    id,
    name: `P${id}`,
    is_on_sale: onSale,
    discount_ends: ends,
  });

  it('shows nothing when no sale has a real end date', async () => {
    queryState.data = { items: [item(1, null), item(2, null)] };
    const { container } = render(<RuknFlashDiscount data={{}} />);
    await act(async () => {});
    expect(container.innerHTML).toBe('');
  });

  it('lists only sales ending within the window, soonest first, under a countdown', async () => {
    queryState.data = {
      items: [
        item(1, iso(now + 3 * 86400000)),
        item(2, iso(now + 3600000)),
        item(3, iso(now + 30 * 86400000)), // beyond the 7-day window
        item(4, iso(now - 3600000)), // already ended
        item(5, iso(now + 7200000), false), // not on sale
      ],
    };
    const { getAllByTestId, getByTestId } = render(<RuknFlashDiscount data={{ title: 'Ending soon' }} />);
    await act(async () => {});
    expect(getAllByTestId('card').map((c) => c.textContent)).toEqual(['P2', 'P1']);
    expect(getByTestId('countdown').textContent).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });
});
