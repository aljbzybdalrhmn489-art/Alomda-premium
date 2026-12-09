import { memo, useState } from 'react';
import type { ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';
import { ProductsSlider } from '../ProductsSlider';
import { LuxurySectionHeading, linkUrl, text } from './LuxurySectionHeading';

/** Dashboard `source` choice → the engine's `product.list` source. */
const SOURCES: Record<string, ProductsListSource> = {
  best_sellers: 'sales',
  latest: 'latest',
  top_rated: 'top-rated',
  category: 'categories',
  selected: 'selected',
};

/** A dropdown value as the dashboard sends it: a string, `{ value }`, or a list of either. */
const choice = (v: unknown): string => {
  if (Array.isArray(v)) return choice(v[0]);
  if (v && typeof v === 'object') {
    const o = v as { value?: unknown; key?: unknown; id?: unknown };
    return choice(o.value ?? o.key ?? o.id);
  }
  return v === null || v === undefined ? '' : String(v);
};

/** Picker ids (categories / products), however the dashboard wraps them. */
const ids = (v: unknown): number[] => {
  if (v && typeof v === 'object' && !Array.isArray(v) && 'source_value' in v) {
    return ids((v as { source_value?: unknown }).source_value);
  }
  const list = Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v];
  return list.map((x) => Number(choice(x))).filter((id) => Number.isFinite(id) && id > 0);
};

export interface LuxuryProductsProps {
  data: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    source?: unknown;
    category?: unknown;
    products?: unknown;
    limit?: number | string;
    display_all_url?: unknown;
    tone?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/**
 * `luxury-products` home block — one curated row of real store products
 * (best sellers, new arrivals, top rated, a category or hand-picked products)
 * under an editorial heading. Place it twice for "Best sellers" and "New
 * arrivals". Loading, empty and error states come from {@link ProductsSlider}
 * (the theme's scroll carousel + `ProductCard`), so cart, options and wishlist
 * behave exactly as everywhere else. `tone: ivory` sets it on a warm band.
 * Styling: `06-brand/home.scss` (`.rk-products`).
 */
export const LuxuryProducts = memo(function LuxuryProducts({ data }: LuxuryProductsProps) {
  const [empty, setEmpty] = useState(false);
  const source = SOURCES[choice(data.source)] ?? 'latest';
  const sourceValue =
    source === 'categories'
      ? ids(data.category)
      : source === 'selected'
        ? ids(data.products)
        : undefined;

  // A category / selection source with nothing picked yet would ask for everything.
  if (sourceValue && !sourceValue.length) return null;
  if (empty) return null;

  const tone = choice(data.tone) === 'ivory' ? ' rk-products--ivory' : '';

  return (
    <div className={`rk-products${tone}`}>
      <div className="container">
        <LuxurySectionHeading
          eyebrow={text(data.eyebrow)}
          title={text(data.title)}
          subtitle={text(data.subtitle)}
          viewAllUrl={linkUrl(data.display_all_url)}
        />
        <ProductsSlider
          data={{
            products: { source, source_value: sourceValue ?? null },
            limit: data.limit,
            position: data.position,
          }}
          onResolve={(count) => setEmpty(count === 0)}
        />
      </div>
    </div>
  );
});
