import { memo, useRef } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useQuery } from '@tanstack/react-query';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { blockLimit } from '../../../lib/blockLimit';
import { useDragScroll } from '../../../hooks/useDragScroll';
import { choice, enabled, flag, ids, text } from './fields';
import { RuknHeading } from './RuknHeading';

export interface RuknCategoriesProps {
  data: {
    title?: string;
    source?: unknown;
    categories?: unknown;
    limit?: number | string;
    enabled?: unknown;
    show_all_tile?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/** Every category in the tree, parents before their children. */
export function flatten(list: Category[]): Category[] {
  return list.flatMap((c) => [c, ...flatten(c.sub_categories ?? c.items ?? [])]);
}

/**
 * A real product category. Salla's categories list also carries the store's
 * built-in links (offers, brands, blog) as entries: those have a word id and
 * no `id_` (the category's raw numeric id, see the engine `Category` type),
 * so a merchant's custom category URL doesn't matter. The `c<id>` page URL is
 * the fallback for a response without `id_`.
 */
export const isProductCategory = (c: Category) =>
  /^\d+$/.test(String(c.id_ ?? '')) || /\/c\d+(?:[/?#]|$)/.test(String(c.url ?? ''));

/** Matches a dashboard picker id against both id forms the API sends (hashed and numeric). */
export const matches = (c: Category, id: string) => String(c.id) === id || String(c.id_ ?? '') === id;

/**
 * Which categories to show: the store's top-level categories in the order the
 * merchant set in Salla, or (source `selected`) the ones picked in the theme
 * editor, in the picked order. Exported for tests.
 */
export function pickCategories(
  list: Category[] | undefined,
  source: string,
  picked: string[],
  limit?: number
): Category[] {
  if (!list?.length) return [];
  const chosen =
    source === 'selected' && picked.length
      ? picked
          .map((id) => flatten(list).find((c) => matches(c, id)))
          .filter((c): c is Category => Boolean(c))
      : list;
  const real = chosen.filter(isProductCategory);
  return limit ? real.slice(0, limit) : real;
}

/**
 * `rukn-categories` home block — "shop by category": the store's real Salla
 * categories (name, image, link) as photo tiles. Nothing is typed into the
 * theme: renaming, re-imaging, reordering or adding a category in the Salla
 * dashboard shows up here as is. A category without an image shows its icon
 * (or first letter) on a quiet ivory tile, never a stock photo.
 * An optional first tile opens the full categories page (`/categories`).
 * One row at every width: swiped on touch screens, dragged with the mouse or
 * scrolled sideways on a computer (scrollbar hidden), never wrapping onto a
 * second line however many categories there are. Loading shows skeleton tiles; no
 * categories (or a failed request) hides the block.
 * Styling: `06-brand/rukn.scss` (`.rk2-cats`).
 */
export const RuknCategories = memo(function RuknCategories({ data }: RuknCategoriesProps) {
  const { t } = useTranslation();
  const { data: list, isPending, isError } = useQuery(category.queries.list());
  const row = useRef<HTMLUListElement>(null);
  const { dragging, ...drag } = useDragScroll<HTMLUListElement>(row);
  const items = pickCategories(
    list,
    choice(data.source) || 'all',
    ids(data.categories),
    blockLimit(data.limit)
  );

  if (!enabled(data.enabled) || isError || (!isPending && !items.length)) return null;
  const allTile = flag(data.show_all_tile, true);

  return (
    <div className="container rk2-cats">
      <RuknHeading title={text(data.title)} />
      {isPending ? (
        <ul className="rk2-cats__list" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            // Static skeleton tiles.
            // react-doctor-disable-next-line react-doctor/no-array-index-as-key
            <li key={i} className="rk2-cats__item rk2-cats__item--skeleton">
              <span className="rk2-cats__media" />
              <span className="rk2-cats__name-skeleton" />
            </li>
          ))}
        </ul>
      ) : (
        <ul ref={row} className={`rk2-cats__list${dragging ? ' is-dragging' : ''}`} {...drag}>
          {allTile && (
            <li className="rk2-cats__item rk2-cats__item--all">
              <Link to="/categories" className="rk2-cats__link">
                <span className="rk2-cats__media">
                  <svg className="rk2-cats__all-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    {[3, 13].flatMap((x) =>
                      [3, 13].map((y) => (
                        <rect key={`${x}-${y}`} x={x} y={y} width="8" height="8" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
                      ))
                    )}
                  </svg>
                </span>
                <span className="rk2-cats__name">{t('blocks.rukn.all_categories', 'All categories')}</span>
              </Link>
            </li>
          )}
          {items.map((c) => {
            const image = text(c.image);
            return (
              <li key={c.id} className="rk2-cats__item">
                <Link to={c.url} className="rk2-cats__link">
                  <span className="rk2-cats__media">
                    {image ? (
                      <img
                        src={getCdnImageUrl(image, { width: 320 }) ?? image}
                        srcSet={`${getCdnImageUrl(image, { width: 320 }) ?? image} 1x, ${getCdnImageUrl(image, { width: 640 }) ?? image} 2x`}
                        alt=""
                        width={240}
                        height={240}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : c.icon ? (
                      <i className={`rk2-cats__icon ${c.icon}`} aria-hidden="true" />
                    ) : (
                      <span className="rk2-cats__monogram" aria-hidden="true">
                        {c.name.trim().charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="rk2-cats__name">{c.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
