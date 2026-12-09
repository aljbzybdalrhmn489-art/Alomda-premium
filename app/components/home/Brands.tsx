import { memo, useRef } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { brand as brandApi } from '@salla.sa/twilight-theme-engine/api/brands';
import type { Brand } from '@salla.sa/twilight-theme-engine/types';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { choice, entityId, flag, text } from './rukn/fields';
import { RuknHeading } from './rukn/RuknHeading';
import { BrandTile } from '../brands/BrandTile';
import { collectBrands } from '../../lib/brands';
import { useStripMotion } from '../../hooks/useStripMotion';

export interface BrandsData {
  brands: Brand[];
  title?: string;
  show_all?: boolean;
  /** `grid` (default) or `strip`: one row of logo cards that moves, swipes and steps sideways. */
  display?: unknown;
  /** Strip only: short line under the title. */
  subtitle?: unknown;
  /** Strip only: `slow` (default), `normal` or `off`. */
  autoplay?: unknown;
  /** Strip only: how many brands at most (default 12). */
  limit?: unknown;
  /** Strip only: the "all brands" button (default on). */
  show_all_button?: unknown;
  position?: number;
  [key: string]: unknown;
}

export interface BrandsProps {
  data: BrandsData;
}

export const Brands = memo(function Brands({ data }: BrandsProps) {
  const { brands, title, show_all: showAll } = data;
  const { t } = useTranslation();
  // Twig's brands block shows "View All" by the theme's setting; the component sends no `show_all`.
  const { theme } = useTwilight();
  const showMoreButton = theme?.settings?.is_more_button_enabled;

  if (choice(data.display) === 'strip') {
    return <BrandsStrip data={data} />;
  }

  if (!brands?.length) return null;

  const gridCols = brands.length > 5 ? 'md:grid-cols-4' : 'md:grid-cols-5';
  const hasLargeItems = brands.length > 5;

  return (
    <>
      <div className="container">
        {(title || showAll) && (
          <div className="s-block__title">
            {title && (
              <div className="right-side">
                <h2>{title}</h2>
              </div>
            )}
            {showMoreButton && (
              <Link to="/brands" className="s-block__display-all">
                {t('blocks.home.display_all', 'View All')}
                <i className="sicon-arrow-left"></i>
              </Link>
            )}
          </div>
        )}

        <div className={`grid grid-cols-2 ${gridCols} grid-flow-row gap-4 lg:gap-8`}>
          {brands.map((brand, index) => {
            const isFirstOrThird = index === 0 || index % 3 === 0;
            return (
              <Link
                key={brand.id}
                to={brand.url}
                className={`brand-item ${hasLargeItems && isFirstOrThird ? 'sm:row-span-2 sm:h-auto' : ''}`}
              >
                <img
                  className="max-h-full"
                  width="400"
                  height="300"
                  // The CDN's 400px (and 800px for sharp screens) copy, not the original upload.
                  src={getCdnImageUrl(brand.logo, { width: 400 }) ?? brand.logo}
                  srcSet={
                    brand.logo
                      ? `${getCdnImageUrl(brand.logo, { width: 400 })} 1x, ${getCdnImageUrl(brand.logo, { width: 800 })} 2x`
                      : undefined
                  }
                  alt={brand.name}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  decoding={index === 0 ? 'sync' : 'async'}
                />
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
});

/** A picked brand: a full Salla `Brand`, or the editor's bare `{ label, value }` selection. */
type BrandRef = Partial<Brand> & { value?: unknown; label?: unknown };

/** The brand's numeric id, whichever shape it came in (see `entityId`). Exported for tests. */
export const brandRefId = (ref: BrandRef): string => entityId(ref);

/** Seconds between two autoplay steps, by the block's `autoplay` choice (0: still). */
export function autoplayInterval(v: unknown): number {
  const c = choice(v);
  if (c === 'off') return 0;
  if (c === 'normal') return 3000;
  return 4500;
}

/** The block's brand count, 4–40, 12 when unset. Exported for tests. */
export function brandLimit(v: unknown): number {
  const n = Math.round(Number(choice(v)));
  return Number.isFinite(n) && n > 0 ? Math.min(40, Math.max(4, n)) : 12;
}

/**
 * The picked brands with their logo and link. Where the block data carries only
 * the selection (no `url` / `name`), each brand is read from Salla's brands API
 * (`api/brands`); one that cannot be read is left out, never shown broken.
 */
function useResolvedBrands(refs: BrandRef[]): { brands: Brand[]; pending: boolean } {
  const missing = refs.filter((r) => !(r.url && r.name)).map(brandRefId).filter(Boolean);
  const results = useQueries({
    queries: missing.map((id) => ({ ...brandApi.queries.detail(id), staleTime: 10 * 60_000 })),
  });
  const brands = refs.flatMap((ref) => {
    if (ref.url && ref.name) return [ref as Brand];
    const found = results[missing.indexOf(brandRefId(ref))]?.data;
    return found?.url ? [found] : [];
  });
  return { brands, pending: results.some((r) => r.isPending) };
}

/**
 * The strip's brands: the ones the merchant picked in the block, in their
 * order; with none picked, the store's own brands from Salla's brands API,
 * page after page until `limit` (never a list of the theme's own).
 */
function useStripBrands(picked: BrandRef[], limit: number): { brands: Brand[]; pending: boolean } {
  const own = useResolvedBrands(picked);
  const usePicked = picked.length > 0;
  const store = useQuery({
    queryKey: ['brands', 'home-strip', limit],
    queryFn: () => collectBrands((page) => brandApi.list(page || undefined), limit),
    enabled: !usePicked,
    staleTime: 10 * 60_000,
  });
  if (usePicked) return { brands: own.brands.slice(0, limit), pending: own.pending };
  return { brands: (store.data as Brand[] | undefined) ?? [], pending: store.isPending };
}

/** Arrow glyph for the strip buttons; points "forward" in reading direction via CSS. */
function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The `strip` display («تسوق حسب العلامة التجارية»): the store's real Salla
 * brands as one row of white logo cards that steps along by itself (calmly,
 * see `useStripMotion`), swipes on touch, drags with a mouse and steps with
 * the arrows, then a button to the brands page.
 * Styling: `06-brand/rukn-brands.scss` (`.rk2-brands`).
 */
function BrandsStrip({ data }: { data: BrandsData }) {
  const { t } = useTranslation();
  const limit = brandLimit(data.limit);
  const { brands, pending } = useStripBrands((data.brands ?? []) as BrandRef[], limit);
  const listRef = useRef<HTMLUListElement>(null);
  const motion = useStripMotion(listRef, brands.length > 1 ? autoplayInterval(data.autoplay) : 0);
  const title = text(data.title);
  const subtitle = text(data.subtitle);
  const viewAll = flag(data.show_all_button, true);

  if (!pending && !brands.length) return null;

  return (
    <div className="container rk2-brands">
      <RuknHeading align="center" title={title} />
      {subtitle && <p className="rk2-brands__subtitle">{subtitle}</p>}
      <div className="rk2-brands__stage">
        <button
          type="button"
          className="rk2-brands__arrow rk2-brands__arrow--prev"
          onClick={motion.prev}
          disabled={!motion.canPrev}
          aria-label={t('blocks.rukn.brands_prev', 'Previous brands')}
        >
          <Chevron />
        </button>
        <ul
          ref={listRef}
          className="rk2-brands__list"
          aria-label={title || t('blocks.rukn.brands_title', 'Brands')}
          aria-busy={pending || undefined}
        >
          {pending
            ? Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="rk2-brands__item" aria-hidden="true">
                  <span className="rk2-brand-tile rk2-brand-tile--skeleton" />
                </li>
              ))
            : brands.map((brand) => (
                <li key={brand.id} className="rk2-brands__item">
                  <BrandTile brand={brand} />
                </li>
              ))}
        </ul>
        <button
          type="button"
          className="rk2-brands__arrow rk2-brands__arrow--next"
          onClick={motion.next}
          disabled={!motion.canNext}
          aria-label={t('blocks.rukn.brands_next', 'Next brands')}
        >
          <Chevron />
        </button>
      </div>
      {viewAll && (
        <div className="rk2-brands__more">
          <Link to="/brands" className="rk2-brands__all">
            {t('blocks.rukn.brands_view_all', 'View all brands')}
            <i className="sicon-keyboard_arrow_left" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
