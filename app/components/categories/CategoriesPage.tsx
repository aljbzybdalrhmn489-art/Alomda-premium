import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { Link, NoContent } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import { flatten, matches, pickCategories } from '../home/rukn/RuknCategories';
import { RuknHeading } from '../home/rukn/RuknHeading';
import { RuknHero } from '../home/rukn/RuknHero';
import { RuknOffers } from '../home/rukn/RuknOffers';
import { choice, flag, ids, rows, text } from '../home/rukn/fields';
import { useDragScroll } from '../../hooks/useDragScroll';
import { children } from './RuknCategoryBand';

/** The theme settings this page reads (`twilight.json`, "صفحة التصنيفات"). */
export type CategoriesPageSettings = {
  categories_page_title?: unknown;
  categories_page_intro?: unknown;
  categories_show_subcategories?: unknown;
  categories_ads_enabled?: unknown;
  categories_ads?: unknown;
  categories_ads_autoplay?: unknown;
  categories_ads_interval?: unknown;
  /** The single banner of earlier versions: still shown when no ad was added. */
  categories_banner_image?: unknown;
  categories_banner_title?: unknown;
  categories_banner_subtitle?: unknown;
  categories_banner_button_text?: unknown;
  categories_banner_url?: unknown;
  categories_products_offers?: unknown;
  categories_products_best?: unknown;
  categories_products_latest?: unknown;
  categories_products_category?: unknown;
};

/**
 * The merchant's ads as hero slides. Rows of a settings collection may arrive
 * keyed `categories_ads.title` or `title`: the prefix is dropped so the hero
 * reads them like its own `slides`. With no ad yet, the single banner of the
 * earlier settings (if filled) is the one slide, so nothing a merchant set is lost.
 */
export function adSlides(settings: CategoriesPageSettings): Record<string, unknown>[] {
  const ads = rows(settings.categories_ads).map((row) =>
    Object.fromEntries(
      Object.entries((row ?? {}) as Record<string, unknown>).map(([k, v]) => [k.slice(k.lastIndexOf('.') + 1), v])
    )
  );
  if (ads.length) return ads;
  const legacy = {
    image: text(settings.categories_banner_image),
    title: text(settings.categories_banner_title),
    subtitle: text(settings.categories_banner_subtitle),
    button_text: text(settings.categories_banner_button_text),
    button_url: settings.categories_banner_url,
  };
  return legacy.image || legacy.title ? [legacy] : [];
}

/**
 * Columns for `count` cards out of `choices` (preferred first): an exact fit if
 * there is one, else a split that never leaves a single card on the last row
 * (which would stretch across it), else the first choice.
 */
export function gridColumns(count: number, choices: number[]): number {
  const fits = choices.filter((c) => c <= count);
  if (!fits.length) return Math.max(1, count);
  return fits.find((c) => count % c === 0) ?? fits.find((c) => count % c !== 1) ?? fits[0];
}

/** Brand sprig: the card's mark when the category has no icon of its own in Salla. */
function Sprig() {
  return (
    <svg className="rk2-catcard__sprig" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M6 26C12 20 18 14 26 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M11 21c-3.5.2-5.5-1.4-6-4 3-.6 5.3.6 6 4Zm4-4.5c-3.3-.6-4.8-2.7-4.6-5.3 2.9.3 4.8 2.1 4.6 5.3Zm4.8-4.4c-3-1.3-3.9-3.7-3.2-6.2 2.7.9 4 3.1 3.2 6.2Zm-6.3 6.7c.9-3.3 3.2-4.6 5.8-4.2-.4 2.9-2.4 4.6-5.8 4.2Zm4.6-4.6c1.5-3 4-3.8 6.4-2.9-1 2.7-3.3 3.8-6.4 2.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** One category card: icon, name and a round arrow on one side; its Salla photo fading in on the other. */
function CategoryCard({ category, eager }: { category: Category; eager: boolean }) {
  const image = text(category.image);
  return (
    <li className="rk2-catcard">
      <Link to={category.url} className="rk2-catcard__link">
        <span className="rk2-catcard__body">
          {category.icon ? (
            <i className={`rk2-catcard__icon ${category.icon}`} aria-hidden="true" />
          ) : (
            <Sprig />
          )}
          <span className="rk2-catcard__name">{category.name}</span>
          <span className="rk2-catcard__go" aria-hidden="true">
            <i className="sicon-keyboard_arrow_left" />
          </span>
        </span>
        <span className={`rk2-catcard__media${image ? '' : ' rk2-catcard__media--empty'}`}>
          {image ? (
            <img
              src={getCdnImageUrl(image, { width: 360 }) ?? image}
              srcSet={`${getCdnImageUrl(image, { width: 360 }) ?? image} 1x, ${getCdnImageUrl(image, { width: 720 }) ?? image} 2x`}
              alt=""
              width={240}
              height={240}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
            />
          ) : (
            // No photo in Salla: the name's first letter in gold, never a stock picture.
            <span className="rk2-catcard__monogram" aria-hidden="true">
              {category.name.trim().charAt(0)}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** Each main category that has sub-categories, as a row of links ("All" first). */
function SubCategories({ parents }: { parents: Category[] }) {
  const { t } = useTranslation();
  const groups = parents.map((p) => ({ parent: p, kids: children(p) })).filter((g) => g.kids.length);
  if (!groups.length) return null;
  return (
    <section className="rk2-catpage__section rk2-subcats">
      <RuknHeading align="start" title={t('blocks.rukn.cat_subcategories', 'Browse by sub-category')} />
      {groups.map(({ parent, kids }) => (
        <div key={parent.id} className="rk2-subcats__group">
          <h3 className="rk2-subcats__name">{parent.name}</h3>
          <ul className="rk2-subcats__list">
            <li>
              <Link to={parent.url} className="rk2-subcats__chip rk2-subcats__chip--all">
                {t('blocks.catalog.all', 'All')}
              </Link>
            </li>
            {kids.map((kid) => (
              <li key={kid.id}>
                <Link to={kid.url} className="rk2-subcats__chip">
                  {kid.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/**
 * The categories index (`/categories`, `app/routes/categories.tsx`):
 *  1. title and the merchant's intro line;
 *  2. every top-level category of the store, from Salla, in the store's order,
 *     as photo cards (a new category in Salla shows up here by itself): a
 *     grid on phones and tablets, one row from `lg` that scrolls sideways
 *     (mouse drag, touch, trackpad) instead of wrapping;
 *  3. the merchant's ads (any number, a slider when more than one);
 *  4. each main category's sub-categories;
 *  5. product rows from the store: offers, best sellers, latest, one category.
 * Every text, image, link and switch is a theme setting; nothing about the
 * catalogue is typed into the theme. Styling: `06-brand/rukn-pages.scss`.
 */
export function CategoriesPage({ categories }: { categories: Category[] }) {
  const { t } = useTranslation();
  const { theme } = useTwilight();
  const settings = (theme?.settings ?? {}) as CategoriesPageSettings;
  const items = pickCategories(categories, 'all', []);
  const title = text(settings.categories_page_title) || t('blocks.rukn.categories', 'Categories');
  const intro = text(settings.categories_page_intro);
  const slides = flag(settings.categories_ads_enabled, true) ? adSlides(settings) : [];
  const categoryId = ids(settings.categories_products_category)[0] ?? choice(settings.categories_products_category);
  const featured = categoryId ? flatten(categories).find((c) => matches(c, categoryId)) : undefined;
  const row = useRef<HTMLUListElement>(null);
  const { dragging, ...drag } = useDragScroll<HTMLUListElement>(row);

  return (
    <div className="rk2-catpage">
      <div className="container">
        <header className="rk2-catpage__head">
          <RuknHeading as="h1" title={title} />
          {intro && <p className="rk2-catpage__intro">{intro}</p>}
        </header>

        {items.length ? (
          <ul
            ref={row}
            className={`rk2-catgrid${dragging ? ' is-dragging' : ''}`}
            style={{ '--cols-md': gridColumns(items.length, [3, 2]) } as CSSProperties}
            {...drag}
          >
            {items.map((c, i) => (
              <CategoryCard key={c.id} category={c} eager={i < 4} />
            ))}
          </ul>
        ) : (
          <NoContent icon="sicon-list" message={t('pages.categories.empty_store', 'No categories yet')} />
        )}
      </div>

      {slides.length > 0 && (
        <div className="rk2-catpage__ads">
          <RuknHero
            data={{
              slides,
              autoplay: settings.categories_ads_autoplay,
              interval: settings.categories_ads_interval as number | string | undefined,
              text_tone: 'light',
            }}
          />
        </div>
      )}

      <div className="container">
        {flag(settings.categories_show_subcategories, true) && <SubCategories parents={items} />}
      </div>

      <div className="rk2-catpage__products">
        {flag(settings.categories_products_offers, true) && (
          <RuknOffers data={{ source: 'offers', title: t('blocks.rukn.cat_offers', 'Special offers'), limit: 8 }} />
        )}
        {featured && (
          <RuknOffers data={{ source: 'category', category: [featured.id_ ?? featured.id], title: featured.name, limit: 8, display_all_url: featured.url }} />
        )}
        {flag(settings.categories_products_best, false) && (
          <RuknOffers data={{ source: 'best_sellers', title: t('blocks.rukn.cat_best', 'Best sellers'), limit: 8 }} />
        )}
        {flag(settings.categories_products_latest, false) && (
          <RuknOffers data={{ source: 'latest', title: t('blocks.rukn.cat_latest', 'New arrivals'), limit: 8 }} />
        )}
      </div>
    </div>
  );
}
