import { useDeferredValue, useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { brand as brandApi } from '@salla.sa/twilight-theme-engine/api/brands';
import { Breadcrumb, NoContent } from '@salla.sa/twilight-theme-engine/common';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { BrandsPageProps } from '@salla.sa/twilight-theme-engine/routes/brands';
import { RuknHeading } from '../home/rukn/RuknHeading';
import { text } from '../home/rukn/fields';
import { BrandTile } from './BrandTile';
import {
  brandLetter,
  brandLetters,
  brandMatches,
  collectRest,
  cursorPage,
  uniqueBrands,
} from '../../lib/brands';

/** Cards shown at first, and added by each "show more". */
export const BRANDS_PAGE_SIZE = 24;

/**
 * Every brand of the store: the first page the route loader read (in the
 * server HTML), then the rest of Salla's pages, read in the browser.
 */
function useAllBrands(first: BrandsPageProps['brands'], next: string | null | undefined, locale: string) {
  const startPage = cursorPage(next);
  const rest = useQuery({
    queryKey: ['brands', 'directory-rest', locale, startPage],
    queryFn: () => collectRest((page) => brandApi.list(page), startPage),
    enabled: startPage > 0,
    staleTime: 5 * 60_000,
  });
  const brands = useMemo(
    () => uniqueBrands([...first, ...((rest.data as typeof first | undefined) ?? [])]),
    [first, rest.data]
  );
  return { brands, loadingRest: startPage > 0 && rest.isPending };
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
      <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg viewBox="0 0 32 32" width="34" height="34" fill="none" aria-hidden="true">
      <path
        d="M17.6 4.5H26a1.5 1.5 0 0 1 1.5 1.5v8.4a1.5 1.5 0 0 1-.44 1.06L15.2 27.3a1.5 1.5 0 0 1-2.12 0l-8.38-8.38a1.5 1.5 0 0 1 0-2.12L16.54 4.94a1.5 1.5 0 0 1 1.06-.44Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="21.5" cy="10.5" r="2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/**
 * `/brands` with the Rukn look: title, the merchant's intro, a search by name,
 * a filter by the brands' first letter (Salla's `ar_char` / `en_char`, the only
 * grouping the brands API carries), and every store brand as a logo card that
 * opens the brand's page. Shows `BRANDS_PAGE_SIZE` cards, then "show more".
 * Rendered by `app/routes/brands.tsx` with `header_style: rukn`; keeps the
 * engine page's hook slots. Styling: `06-brand/rukn-brands.scss`.
 */
export function RuknBrandsPage({ page, brands: first, pagination }: BrandsPageProps) {
  const { t, locale } = useTranslation();
  const { theme } = useTwilight();
  const settings = (theme?.settings ?? {}) as { brands_page_intro?: unknown };
  const { brands, loadingRest } = useAllBrands(first ?? [], pagination?.next, locale);
  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState('');
  const [shown, setShown] = useState(BRANDS_PAGE_SIZE);
  const deferred = useDeferredValue(query);
  const searchId = useId();

  const letters = useMemo(() => brandLetters(brands, locale), [brands, locale]);
  const found = useMemo(
    () =>
      brands.filter(
        (b) => brandMatches(b, deferred) && (!letter || brandLetter(b, locale) === letter)
      ),
    [brands, deferred, letter, locale]
  );
  const visible = found.slice(0, shown);
  const filtering = Boolean(deferred.trim() || letter);
  const intro =
    text(settings.brands_page_intro) ??
    t('blocks.rukn.brands_page_intro', 'Shop the products of the brands in our store');
  const title = page?.title || t('blocks.rukn.brands_title', 'Brands');

  const pick = (value: string) => {
    setLetter(value);
    setShown(BRANDS_PAGE_SIZE);
  };

  return (
    <div className="rk2-brandspage">
      <div className="container">
        {page && <Breadcrumb page={page} />}
        <header className="rk2-brandspage__head">
          <RuknHeading as="h1" title={title} icon={<TagIcon />} />
          {intro && <p className="rk2-brandspage__intro">{intro}</p>}
        </header>

        {brands.length > 0 ? (
          <>
            <div className="rk2-brandspage__search" role="search">
              <label htmlFor={searchId} className="sr-only">
                {t('blocks.rukn.brands_search', 'Search for a brand…')}
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShown(BRANDS_PAGE_SIZE);
                }}
                placeholder={t('blocks.rukn.brands_search', 'Search for a brand…')}
                autoComplete="off"
                enterKeyHint="search"
              />
              <SearchIcon />
            </div>

            {letters.length > 1 && (
              <div
                className="rk2-brandspage__letters"
                role="group"
                aria-label={t('blocks.rukn.brands_letters', 'Filter by first letter')}
              >
                <button
                  type="button"
                  className="rk2-brandspage__chip rk2-brandspage__chip--all"
                  aria-pressed={!letter}
                  onClick={() => pick('')}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                    <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
                    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
                    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
                    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                  {t('blocks.catalog.all', 'All')}
                </button>
                {letters.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className="rk2-brandspage__chip"
                    aria-pressed={letter === l}
                    onClick={() => pick(letter === l ? '' : l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}

            <p className="rk2-brandspage__count" aria-live="polite">
              {t('blocks.rukn.brands_count', 'Brands:')} <bdi>{found.length}</bdi>
              {loadingRest && (
                <span className="rk2-brandspage__loading">
                  {' · '}
                  {t('blocks.rukn.brands_loading_rest', 'Loading the rest…')}
                </span>
              )}
            </p>

            <HookSlot name="brands:index.items.start" />
            {visible.length > 0 ? (
              <ul className="rk2-brandspage__grid">
                {visible.map((b, i) => (
                  <li key={b.id}>
                    <BrandTile brand={b} width={320} eager={i < 8 && !filtering} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rk2-brandspage__empty">
                {t('blocks.rukn.brands_no_match', 'No brand matches your search')}
              </p>
            )}
            <HookSlot name="brands:index.items.end" />

            {found.length > shown && (
              <div className="rk2-brandspage__more">
                <button
                  type="button"
                  className="rk2-brandspage__more-btn"
                  onClick={() => setShown((n) => n + BRANDS_PAGE_SIZE)}
                >
                  {t('blocks.rukn.brands_show_more', 'Show more')}
                  <span className="rk2-brandspage__more-count">
                    (<bdi>{found.length - shown}</bdi>)
                  </span>
                </button>
              </div>
            )}
          </>
        ) : (
          <NoContent
            icon="sicon-award-ribbon"
            message={t('pages.brands.non_brands', 'No brands yet')}
            actionLabel={t('common.elements.back_home', 'Back to home')}
          />
        )}
      </div>
    </div>
  );
}
