import { useQuery } from '@tanstack/react-query';
import { category as categoryApi } from '@salla.sa/twilight-theme-engine/api/category';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useNavigate } from '@salla.sa/twilight-theme-engine/providers';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import { flatten, isProductCategory, matches } from '../home/rukn/RuknCategories';
import { text } from '../home/rukn/fields';
import { ArrowRightIcon } from '../icons';

/** A category's own product sub-categories (Salla sends `sub_categories` or `items`). */
export const children = (c: Category | undefined): Category[] =>
  (c?.sub_categories ?? c?.items ?? []).filter(isProductCategory);

/** Plain text of a category description, which Salla may send as HTML. */
export function plainText(html: unknown): string {
  return typeof html === 'string'
    ? html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
}

export interface CategoryChip {
  key: string;
  label: string;
  url: string;
  current: boolean;
}

/**
 * The chips under the band: "All" plus the category's sub-categories, or, on
 * a sub-category without children of its own, its parent ("All") and its
 * siblings with itself marked. None for a lone top-level category. Exported
 * for tests.
 */
export function categoryChips(
  tree: Category[] | undefined,
  id: string | undefined,
  allLabel: string
): CategoryChip[] {
  if (!tree?.length || !id) return [];
  const all = flatten(tree);
  const self = all.find((c) => matches(c, id));
  if (!self) return [];
  const own = children(self);
  const parent = own.length ? undefined : all.find((c) => children(c).some((k) => k === self));
  const head = own.length ? self : parent;
  if (!head) return [];
  const list = own.length ? own : children(parent);
  return [
    { key: `all-${head.id}`, label: allLabel, url: head.url, current: head === self },
    ...list.map((c) => ({ key: String(c.id), label: c.name, url: c.url, current: c === self })),
  ];
}

/**
 * The chips the page can draw before the categories tree has loaded, from the
 * category the list's loader already sent (`source.entity`, server-rendered):
 * "All" plus its own sub-categories, the same chips {@link categoryChips}
 * gives once the tree is in. A category without sub-categories of its own gets
 * none here (whether it has siblings is only known from the tree), so no row
 * is reserved for a category that may have no chips at all. Exported for tests.
 */
export function entityChips(entity: Category | undefined, allLabel: string): CategoryChip[] {
  const own = children(entity);
  if (!entity || !own.length) return [];
  return [
    { key: `all-${entity.id}`, label: allLabel, url: entity.url, current: true },
    ...own.map((c) => ({ key: String(c.id), label: c.name, url: c.url, current: false })),
  ];
}

/**
 * Rukn title band of a category's product list: back button, the category's
 * name and description, its own photo, and its sub-categories as chips. All
 * of it is the store's Salla data (the list's `source.entity` and the cached
 * categories tree). Rendered by `ProductListPage` with `header_style: rukn`.
 * Styling: `06-brand/rukn-pages.scss` (`.rk2-band`).
 */
export function RuknCategoryBand({
  title,
  categoryId,
  entity,
}: {
  title: string;
  categoryId?: string;
  entity?: Category;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: tree } = useQuery(categoryApi.queries.list());
  const self = (categoryId && tree ? flatten(tree).find((c) => matches(c, categoryId)) : undefined) ?? entity;
  const description = plainText(self?.description ?? entity?.description);
  const image = text(self?.image ?? entity?.image);
  const allLabel = t('blocks.catalog.all', 'All');
  // The tree is fetched in the browser: until it is in, draw the chips the
  // server-rendered category already gives, so the band does not grow later.
  const chips = tree ? categoryChips(tree, categoryId, allLabel) : entityChips(entity, allLabel);

  return (
    <section className="rk2-band" aria-labelledby="rk2-band-title">
      <div className="rk2-band__panel">
        <div className="container rk2-band__inner">
          <button
            type="button"
            className="rk2-band__back"
            onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/'))}
            aria-label={t('blocks.header.back', 'Back')}
          >
            <ArrowRightIcon aria-hidden="true" />
          </button>
          <div className="rk2-band__copy">
            <h1 className="rk2-band__title" id="rk2-band-title">
              {title}
            </h1>
            {description && <p className="rk2-band__text">{description}</p>}
          </div>
          {image && (
            <div className="rk2-band__media">
              <img
                src={getCdnImageUrl(image, { width: 360 }) ?? image}
                alt=""
                width={180}
                height={180}
                decoding="async"
              />
            </div>
          )}
        </div>
      </div>
      {chips.length > 0 && (
        <nav className="rk2-chips" aria-label={t('common.titles.categories', 'Categories')}>
          <ul className="container rk2-chips__list">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  to={chip.url}
                  className={`rk2-chip${chip.current ? ' is-current' : ''}`}
                  aria-current={chip.current ? 'page' : undefined}
                >
                  {chip.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}
