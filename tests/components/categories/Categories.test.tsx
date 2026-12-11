import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import {
  CategoriesPage,
  adSlides,
  gridColumns,
} from '../../../app/components/categories/CategoriesPage';
import { linkUrl } from '../../../app/components/home/rukn/fields';
import {
  categoryChips,
  entityChips,
  plainText,
  RuknCategoryBand,
} from '../../../app/components/categories/RuknCategoryBand';
import { isProductCategory } from '../../../app/components/home/rukn/RuknCategories';

const theme = { settings: {} as Record<string, unknown> };
const query: { data?: Category[] } = {};

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme }),
  useNavigate: () => vi.fn(),
}));
vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({
  getCdnImageUrl: (src?: string) => src,
  getCdnImageSrcSet: () => undefined,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className, ...rest }: Record<string, unknown>) => (
    <a href={String(to)} className={className as string} {...(rest as Record<string, unknown>)}>
      {children as React.ReactNode}
    </a>
  ),
  NoContent: ({ message }: { message: string }) => <p data-testid="no-content">{message}</p>,
}));
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: { queries: { list: () => ({ queryKey: ['categories'] }) } },
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: query.data }),
}));

const heroProps = vi.fn();
vi.mock('../../../app/components/home/rukn/RuknHero', () => ({
  RuknHero: (props: { data: { slides: { title?: string }[] } }) => {
    heroProps(props);
    return <div data-testid="ads">{props.data.slides.map((s) => s.title).join('|')}</div>;
  },
}));
const offersProps = vi.fn();
vi.mock('../../../app/components/home/rukn/RuknOffers', () => ({
  RuknOffers: (props: { data: { title?: string } }) => {
    offersProps(props.data);
    return <section data-testid="row">{props.data.title}</section>;
  },
}));

const cat = (id: number, name: string, extra: Partial<Category> = {}): Category => ({
  id: `h${id}`,
  id_: id,
  name,
  url: `https://store.test/${name.toLowerCase().replace(/\s/g, '-')}/c${id}`,
  ...extra,
});

const tree: Category[] = [
  cat(1, 'Skin care', {
    image: 'skin.jpg',
    icon: 'sicon-star',
    description: '<p class="ql-direction-rtl">Healthy&nbsp;glow</p>',
    sub_categories: [cat(11, 'Serums'), cat(12, 'Cleansers')],
  }),
  cat(2, 'Perfume'),
  // A built-in link Salla lists beside the categories, with a custom-looking URL.
  { id: 'offers', name: 'Offers', url: 'https://store.test/offers' } as Category,
];

beforeEach(() => {
  theme.settings = {};
  query.data = tree;
  heroProps.mockClear();
  offersProps.mockClear();
});

describe('isProductCategory', () => {
  it('trusts the numeric id_, even when a merchant renamed the category URL', () => {
    expect(isProductCategory({ id: 'x', id_: 5, name: 'A', url: 'https://s.test/my-link' })).toBe(true);
    expect(isProductCategory({ id: 'blog', name: 'Blog', url: 'https://s.test/blog' })).toBe(false);
  });
});

describe('CategoriesPage', () => {
  it('renders the store categories from Salla, never the built-in links', () => {
    const { container } = render(<CategoriesPage categories={tree} />);
    expect(container.querySelector('h1')?.textContent).toBe('Categories');
    const links = [...container.querySelectorAll('a.rk2-catcard__link')];
    expect(links.map((a) => a.querySelector('.rk2-catcard__name')?.textContent)).toEqual([
      'Skin care',
      'Perfume',
    ]);
    expect(links[0].getAttribute('href')).toBe('https://store.test/skin-care/c1');
    expect(container.querySelector('.rk2-catcard__media img')?.getAttribute('src')).toBe('skin.jpg');
    // No photo: a monogram, not a stock picture.
    expect(container.querySelectorAll('.rk2-catcard__monogram')).toHaveLength(1);
    // No intro or banner unless the merchant sets them.
    expect(container.querySelector('.rk2-catpage__intro')).toBeNull();
    expect(heroProps).not.toHaveBeenCalled();
    // A category without its own Salla icon gets the brand sprig.
    expect(container.querySelectorAll('.rk2-catcard__icon')).toHaveLength(1);
    expect(container.querySelectorAll('.rk2-catcard__sprig')).toHaveLength(1);
  });

  it('lays the cards out by count on tablets, and as one scrolling row (no desktop columns) on computers', () => {
    const { container } = render(<CategoriesPage categories={tree} />);
    const list = container.querySelector('ul.rk2-catgrid') as HTMLElement;
    expect(list.style.getPropertyValue('--cols-md')).toBe('2');
    // The computer row never wraps, so it takes no column count.
    expect(list.style.getPropertyValue('--cols-lg')).toBe('');
  });

  it('can be dragged sideways with the mouse, and the click ending a drag opens nothing', () => {
    const { container } = render(<CategoriesPage categories={tree} />);
    const list = container.querySelector('ul.rk2-catgrid') as HTMLElement;
    const link = list.querySelector('a') as HTMLElement;
    fireEvent.pointerDown(list, { pointerType: 'mouse', button: 0, clientX: 300 });
    fireEvent.pointerMove(list, { clientX: 200 });
    expect(list.classList.contains('is-dragging')).toBe(true);
    fireEvent.pointerUp(list, { clientX: 200 });
    expect(list.classList.contains('is-dragging')).toBe(false);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    // A plain click afterwards goes through.
    const next = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  it('leaves touch to the browser (native swipe), no drag state', () => {
    const { container } = render(<CategoriesPage categories={tree} />);
    const list = container.querySelector('ul.rk2-catgrid') as HTMLElement;
    fireEvent.pointerDown(list, { pointerType: 'touch', button: 0, clientX: 300 });
    fireEvent.pointerMove(list, { clientX: 100 });
    expect(list.classList.contains('is-dragging')).toBe(false);
  });

  it("uses the merchant's title and intro", () => {
    theme.settings = { categories_page_title: 'Our departments', categories_page_intro: 'Our whole range' };
    const { container } = render(<CategoriesPage categories={tree} />);
    expect(container.querySelector('h1')?.textContent).toBe('Our departments');
    expect(container.querySelector('.rk2-catpage__intro')?.textContent).toBe('Our whole range');
  });

  it('shows the ads as one slider, and hides them with the switch', () => {
    theme.settings = {
      categories_ads: [
        { 'categories_ads.title': 'Gifts', 'categories_ads.image': 'g.jpg', 'categories_ads.button_url': '/gifts' },
        { title: 'Sets', image: 's.jpg' },
      ],
      categories_ads_autoplay: false,
      categories_ads_interval: 7,
    };
    const { getByTestId, queryByTestId, rerender } = render(<CategoriesPage categories={tree} />);
    expect(getByTestId('ads').textContent).toBe('Gifts|Sets');
    expect(heroProps.mock.lastCall?.[0].data).toMatchObject({ autoplay: false, interval: 7, text_tone: 'light' });

    theme.settings = { ...theme.settings, categories_ads_enabled: false };
    rerender(<CategoriesPage categories={[...tree]} />);
    expect(queryByTestId('ads')).toBeNull();
  });

  it('lists each main category with its sub-categories, "All" first', () => {
    const { container } = render(<CategoriesPage categories={tree} />);
    const groups = [...container.querySelectorAll('.rk2-subcats__group')];
    expect(groups.map((g) => g.querySelector('h3')?.textContent)).toEqual(['Skin care']);
    expect([...groups[0].querySelectorAll('a')].map((a) => a.textContent)).toEqual(['All', 'Serums', 'Cleansers']);

    theme.settings = { categories_show_subcategories: false };
    const off = render(<CategoriesPage categories={tree} />);
    expect(off.container.querySelector('.rk2-subcats')).toBeNull();
  });

  it('adds the product rows the merchant switched on, the picked category by its name', () => {
    render(<CategoriesPage categories={tree} />);
    expect(offersProps.mock.calls.map(([d]) => d.source)).toEqual(['offers']);

    offersProps.mockClear();
    theme.settings = {
      categories_products_offers: false,
      categories_products_best: true,
      categories_products_latest: true,
      categories_products_category: [{ label: 'Perfume', value: 2 }],
    };
    render(<CategoriesPage categories={tree} />);
    expect(offersProps.mock.calls.map(([d]) => [d.source, d.title])).toEqual([
      ['category', 'Perfume'],
      ['best_sellers', 'Best sellers'],
      ['latest', 'New arrivals'],
    ]);
    expect(offersProps.mock.calls[0][0].category).toEqual([2]);
  });

  it('says so when the store has no categories', () => {
    const { getByTestId } = render(<CategoriesPage categories={[]} />);
    expect(getByTestId('no-content').textContent).toBe('No categories yet');
  });
});

describe('adSlides', () => {
  it('reads both row key forms', () => {
    expect(
      adSlides({ categories_ads: [{ 'categories_ads.title': 'A', 'categories_ads.enabled': false }, { title: 'B' }] })
    ).toEqual([{ title: 'A', enabled: false }, { title: 'B' }]);
  });

  it('falls back to the earlier single banner, so a banner set before is not lost', () => {
    expect(
      adSlides({ categories_banner_title: 'Gifts', categories_banner_image: 'g.jpg', categories_banner_url: '/gifts' })
    ).toMatchObject([{ title: 'Gifts', image: 'g.jpg', button_url: '/gifts' }]);
    expect(adSlides({})).toEqual([]);
  });
});

describe('gridColumns', () => {
  it('fits the rows exactly when it can and never leaves one card alone', () => {
    expect(gridColumns(5, [4, 5, 3, 6])).toBe(5);
    expect(gridColumns(8, [4, 5, 3, 6])).toBe(4);
    expect(gridColumns(9, [4, 5, 3, 6])).toBe(3);
    expect(gridColumns(7, [4, 5, 3, 6])).toBe(4); // 4 + 3
    expect(gridColumns(5, [3, 2])).toBe(3); // 3 + 2
    expect(gridColumns(2, [4, 5, 3, 6])).toBe(2);
  });
});

describe('linkUrl', () => {
  it('keeps store paths and safe addresses, drops script links', () => {
    expect(linkUrl('/offers')).toBe('/offers');
    expect(linkUrl({ url: 'https://example.com/a' })).toBe('https://example.com/a');
    expect(linkUrl('javascript:alert(1)')).toBeUndefined();
    expect(linkUrl({ url: 'data:text/html,x' })).toBeUndefined();
    expect(linkUrl('//evil.test')).toBeUndefined();
  });
});

describe('categoryChips', () => {
  it('lists "All" and the sub-categories of a parent', () => {
    const chips = categoryChips(tree, '1', 'All');
    expect(chips.map((c) => [c.label, c.current])).toEqual([
      ['All', true],
      ['Serums', false],
      ['Cleansers', false],
    ]);
  });

  it('lists the parent and the siblings on a sub-category, itself marked', () => {
    const chips = categoryChips(tree, 'h12', 'All');
    expect(chips.map((c) => [c.label, c.current])).toEqual([
      ['All', false],
      ['Serums', false],
      ['Cleansers', true],
    ]);
    expect(chips[0].url).toBe('https://store.test/skin-care/c1');
  });

  it('has none for a lone category or an unknown id', () => {
    expect(categoryChips(tree, '2', 'All')).toEqual([]);
    expect(categoryChips(tree, '999', 'All')).toEqual([]);
    expect(categoryChips(undefined, '1', 'All')).toEqual([]);
  });
});

describe('entityChips', () => {
  it('gives "All" and the own sub-categories, the same chips the tree gives later', () => {
    const parent = tree[0];
    expect(entityChips(parent, 'All')).toEqual(categoryChips(tree, '1', 'All'));
  });

  it('has none without own sub-categories (siblings need the tree), so no empty row is kept', () => {
    expect(entityChips(cat(2, 'Perfume'), 'All')).toEqual([]);
    expect(entityChips(cat(12, 'Cleansers'), 'All')).toEqual([]);
    expect(entityChips(undefined, 'All')).toEqual([]);
  });
});

describe('RuknCategoryBand', () => {
  it('shows the category name, its description as text, its photo and the chips', () => {
    const { container } = render(<RuknCategoryBand title="Skin care" categoryId="1" />);
    expect(container.querySelector('h1')?.textContent).toBe('Skin care');
    expect(container.querySelector('.rk2-band__text')?.textContent).toBe('Healthy glow');
    expect(container.querySelector('.rk2-band__media img')?.getAttribute('src')).toBe('skin.jpg');
    expect(container.querySelectorAll('.rk2-chip')).toHaveLength(3);
    expect(container.querySelector('.rk2-chip.is-current')?.getAttribute('aria-current')).toBe('page');
  });

  it('falls back to the list entity before the categories tree loads', () => {
    query.data = undefined;
    const { container } = render(
      <RuknCategoryBand title="Perfume" categoryId="2" entity={cat(2, 'Perfume', { image: 'p.jpg' })} />
    );
    expect(container.querySelector('.rk2-band__media img')?.getAttribute('src')).toBe('p.jpg');
    expect(container.querySelector('.rk2-chips')).toBeNull();
    expect(container.querySelector('.rk2-band__text')).toBeNull();
  });

  it("draws a parent's chips before the tree loads, as the same links once it is in (no late row)", () => {
    query.data = undefined;
    const before = render(<RuknCategoryBand title="Skin care" categoryId="1" entity={tree[0]} />).container;
    const links = (c: HTMLElement) =>
      [...c.querySelectorAll('.rk2-chip')].map((a) => [a.textContent, a.getAttribute('href'), a.classList.contains('is-current')]);
    expect(links(before)).toHaveLength(3);
    query.data = tree;
    const after = render(<RuknCategoryBand title="Skin care" categoryId="1" entity={tree[0]} />).container;
    expect(links(before)).toEqual(links(after));
  });
});

describe('plainText', () => {
  it('strips markup and collapses spaces', () => {
    expect(plainText('<p>A&nbsp;<b>B</b></p>\n C')).toBe('A B C');
    expect(plainText(undefined)).toBe('');
  });
});
