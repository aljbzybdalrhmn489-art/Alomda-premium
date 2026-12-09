import { memo, useState } from 'react';
import type { ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';
import { ProductsSlider } from '../ProductsSlider';
import { choice, enabled, flag, ids, linkUrl, text } from './fields';
import { RuknHeading } from './RuknHeading';

/** Dashboard `source` choice → the engine's `product.list` source. */
const SOURCES: Record<string, ProductsListSource> = {
  offers: 'offers',
  latest: 'latest',
  best_sellers: 'sales',
  top_rated: 'top-rated',
  category: 'categories',
  selected: 'selected',
};

/** The store's built-in pages for the sources that have one ("view all" fallback). */
/** The API's sort values the editor offers; anything else keeps the store's own order. */
const SORTS = new Set(['ourSuggest', 'bestSell', 'topRated', 'priceFromLowToTop', 'priceFromTopToLow']);

/** A column count from the editor, kept inside the range it allows. */
const columns = (v: unknown, fallback: number, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};

const BUILT_IN_PAGES: Partial<Record<ProductsListSource, string>> = {
  offers: '/offers',
  latest: '/products?source=latest',
  sales: '/products?source=sales',
};

export interface RuknOffersProps {
  data: {
    title?: string;
    source?: unknown;
    category?: unknown;
    products?: unknown;
    limit?: number | string;
    display_all_url?: unknown;
    show_discount?: unknown;
    enabled?: unknown;
    sort?: unknown;
    layout?: unknown;
    columns_mobile?: number | string;
    columns_desktop?: number | string;
    autoplay?: unknown;
    position?: number;
    [key: string]: unknown;
  };
  /** Product ids to leave out (the cart's suggestions skip what is already in it). */
  exclude?: number[];
}

/** The "%" seal beside the heading (decorative). */
const PercentSeal = (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path
      d="M16 2.5l3 2.3 3.7-.4 1.5 3.4 3.4 1.5-.4 3.7 2.3 3-2.3 3 .4 3.7-3.4 1.5-1.5 3.4-3.7-.4-3 2.3-3-2.3-3.7.4-1.5-3.4-3.4-1.5.4-3.7L2.5 16l2.3-3-.4-3.7 3.4-1.5 1.5-3.4 3.7.4L16 2.5z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M11.5 20.5l9-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="12" cy="12" r="1.8" fill="currentColor" />
    <circle cx="20" cy="20" r="1.8" fill="currentColor" />
  </svg>
);

/**
 * `rukn-offers` home block — "latest offers": a row of the store's real
 * products from Salla (by default the `offers` source: products on sale), each
 * card marked with its real discount percentage. Name, photo, price, sale price,
 * link, add-to-cart and wishlist all come from the theme's `ProductCard` via
 * {@link ProductsSlider}, exactly as on every other page. With no matching
 * products the whole block (heading included) disappears; so does a block the
 * merchant switched off. Order, a grid of N columns in place of the swipe row,
 * and an optional autoplay (paused on interaction / reduced motion) are editor
 * settings.
 * Styling: `06-brand/rukn.scss` (`.rk2-offers`).
 */
export const RuknOffers = memo(function RuknOffers({ data, exclude }: RuknOffersProps) {
  const [empty, setEmpty] = useState(false);
  const source = SOURCES[choice(data.source)] ?? 'offers';
  const picked =
    source === 'categories'
      ? ids(data.category)
      : source === 'selected'
        ? ids(data.products)
        : undefined;
  const sourceValue = picked?.map(Number).filter((id) => Number.isFinite(id) && id > 0);

  // A category / selection source with nothing picked yet would ask for everything.
  if (sourceValue && !sourceValue.length) return null;
  if (empty || !enabled(data.enabled)) return null;

  const sort = SORTS.has(choice(data.sort)) ? choice(data.sort) : undefined;
  const grid =
    choice(data.layout) === 'grid'
      ? {
          mobile: columns(data.columns_mobile, 2, 1, 3),
          desktop: columns(data.columns_desktop, 4, 3, 6),
        }
      : undefined;

  const viewAll = linkUrl(data.display_all_url) ?? BUILT_IN_PAGES[source];

  return (
    <div className="rk2-offers">
      <div className="container">
        <RuknHeading
          align="start"
          title={text(data.title)}
          icon={source === 'offers' ? PercentSeal : undefined}
          viewAllUrl={viewAll}
        />
        <ProductsSlider
          data={{
            products: { source, source_value: sourceValue ?? null },
            limit: data.limit,
            position: data.position,
          }}
          discountBadge={flag(data.show_discount, true)}
          sort={sort === 'ourSuggest' ? undefined : sort}
          grid={grid}
          autoPlay={!grid && flag(data.autoplay, false)}
          exclude={exclude}
          onResolve={(count) => setEmpty(count === 0)}
        />
      </div>
    </div>
  );
});
