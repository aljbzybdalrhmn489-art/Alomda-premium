import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { LuxuryHero } from '../../../app/components/home/luxury/LuxuryHero';
import { LuxuryCategories } from '../../../app/components/home/luxury/LuxuryCategories';
import { LuxuryProducts } from '../../../app/components/home/luxury/LuxuryProducts';
import { LuxuryFeatures } from '../../../app/components/home/luxury/LuxuryFeatures';
import { LuxuryStory } from '../../../app/components/home/luxury/LuxuryStory';
import { LuxuryBrands } from '../../../app/components/home/luxury/LuxuryBrands';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { name: 'ركن روائع الخليج' } }),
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

const sliderProps = vi.fn();
vi.mock('../../../app/components/home/ProductsSlider', () => ({
  ProductsSlider: (props: unknown) => {
    sliderProps(props);
    return <div data-testid="slider" />;
  },
}));

describe('LuxuryHero', () => {
  it('renders the merchant texts, image and both calls to action', () => {
    const { container } = render(
      <LuxuryHero
        data={{
          eyebrow: 'Eyebrow',
          title: 'Title',
          subtitle: 'Lead',
          image: 'hero.jpg',
          primary_text: 'Shop',
          primary_url: '/shop',
          secondary_text: 'New',
          secondary_url: { url: '/new' },
          position: 1,
        }}
      />
    );
    expect(container.querySelector('h2')?.textContent).toBe('Title');
    const img = container.querySelector('.rk-hero__img');
    expect(img?.getAttribute('src')).toBe('hero.jpg');
    expect(img?.getAttribute('loading')).toBe('eager');
    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/shop', '/new']);
  });

  it('falls back to the store name and a monogram, and drops buttons without a link', () => {
    const { container } = render(<LuxuryHero data={{ primary_text: 'Shop' }} />);
    expect(container.querySelector('h2')?.textContent).toBe('ركن روائع الخليج');
    expect(container.querySelector('.rk-hero__placeholder')?.textContent).toBe('ر');
    expect(container.querySelector('.rk-hero__actions')).toBeNull();
  });
});

describe('LuxuryCategories', () => {
  it('renders nothing without items', () => {
    const { container } = render(<LuxuryCategories data={{ items: [] }} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders a linked tile per category', () => {
    const { container } = render(
      <LuxuryCategories
        data={{
          title: 'Shop by category',
          items: [
            { title: 'Skincare', image: 'a.jpg', url: '/skincare' },
            { title: 'Fragrance', url: '/fragrance' },
          ],
        }}
      />
    );
    expect(container.querySelectorAll('.rk-cats__item')).toHaveLength(2);
    expect(container.querySelector('.rk-cats__list--2')).toBeTruthy();
    expect(container.querySelectorAll('a')[1].getAttribute('href')).toBe('/fragrance');
    expect(container.querySelector('.rk-cats__placeholder')?.textContent).toBe('F');
  });
});

describe('LuxuryProducts', () => {
  beforeEach(() => sliderProps.mockClear());

  const lastData = () =>
    (sliderProps.mock.calls.at(-1)?.[0] as { data: { products: unknown; limit: unknown } }).data;

  it('maps best sellers to the sales source', () => {
    render(<LuxuryProducts data={{ title: 'Best', source: [{ value: 'best_sellers' }], limit: 8 }} />);
    expect(lastData().products).toEqual({ source: 'sales', source_value: null });
    expect(lastData().limit).toBe(8);
  });

  it('passes the chosen category ids', () => {
    render(<LuxuryProducts data={{ source: 'category', category: [{ value: '12' }] }} />);
    expect(lastData().products).toEqual({ source: 'categories', source_value: [12] });
  });

  it('renders nothing for a category source with no category picked', () => {
    const { container } = render(<LuxuryProducts data={{ source: 'category' }} />);
    expect(container.innerHTML).toBe('');
    expect(sliderProps).not.toHaveBeenCalled();
  });

  it('defaults to the latest products', () => {
    render(<LuxuryProducts data={{}} />);
    expect(lastData().products).toEqual({ source: 'latest', source_value: null });
  });
});

describe('LuxuryFeatures', () => {
  it('renders nothing without merchant items (ships no default claims)', () => {
    const { container } = render(<LuxuryFeatures data={{ items: [] }} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders each titled item with an icon, falling back for unknown icons', () => {
    const { container } = render(
      <LuxuryFeatures
        data={{ items: [{ icon: 'gift', title: 'Gift wrap', text: 'Ready to give' }, { icon: 'nope', title: 'X' }, { title: '' }] }}
      />
    );
    expect(container.querySelectorAll('.rk-features__item')).toHaveLength(2);
    expect(container.querySelectorAll('svg path')).toHaveLength(2);
    expect(container.querySelector('.rk-features__desc')?.textContent).toBe('Ready to give');
  });
});

describe('LuxuryStory', () => {
  it('renders nothing when empty', () => {
    const { container } = render(<LuxuryStory data={{}} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders the story, its side and a linked button', () => {
    const { container } = render(
      <LuxuryStory
        data={{ image: 's.jpg', title: 'Story', text: 'Body', button_text: 'Go', button_url: '/offers', image_side: [{ value: 'end' }] }}
      />
    );
    expect(container.querySelector('.rk-story--image-end')).toBeTruthy();
    expect(container.querySelector('h2')?.textContent).toBe('Story');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/offers');
  });
});

describe('LuxuryBrands', () => {
  it('renders a logo when given, otherwise a wordmark', () => {
    const { container } = render(
      <LuxuryBrands data={{ title: 'Brands', items: [{ name: 'A', logo: 'a.png', url: '/a' }, { name: 'B' }] }} />
    );
    expect(container.querySelector('.rk-brands__item img')?.getAttribute('alt')).toBe('A');
    expect(container.querySelector('.rk-brands__wordmark')?.textContent).toBe('B');
    const links = [...container.querySelectorAll('.rk-brands__link')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/a', '/brands']);
  });
});

// `preview/` is a developer's local preview (git-ignored): checked when present, skipped in a
// clean checkout or CI, which do not have it.
const previewLayout = resolve(__dirname, '../../../preview/rukn-home.layout.json');
describe.skipIf(!existsSync(previewLayout))('local preview layout (preview/rukn-home.layout.json)', () => {
  const root = resolve(__dirname, '../../..');
  const template = existsSync(previewLayout)
    ? JSON.parse(readFileSync(previewLayout, 'utf8'))
    : { layout: [], settings: {} };
  const manifest = JSON.parse(readFileSync(resolve(root, 'twilight.json'), 'utf8'));
  const router = readFileSync(resolve(root, 'app/router.tsx'), 'utf8');

  it('only places blocks twilight.json declares and the router registers', () => {
    const declared = new Set(manifest.components.map((c: { path: string }) => c.path.replace(/^home\./, '')));
    for (const block of template.layout) {
      expect(declared.has(block.path)).toBe(true);
      expect(router).toContain(`'${block.path}':`);
    }
  });

  it('only overrides settings twilight.json declares', () => {
    const ids = new Set(manifest.settings.map((s: { id: string }) => s.id));
    for (const id of Object.keys(template.settings)) expect(ids.has(id)).toBe(true);
  });

  it('points every asset: image at a file in preview/assets', () => {
    // Whole string values only (the template's $comment mentions the syntax too).
    const assets = (JSON.stringify(template.layout).match(/"asset:[^"]+"/g) ?? []).map((m) =>
      m.slice(1, -1)
    );
    expect(assets.length).toBeGreaterThan(0);
    for (const ref of assets) {
      expect(existsSync(resolve(root, 'preview/assets', ref.slice('asset:'.length)))).toBe(true);
    }
  });
});
