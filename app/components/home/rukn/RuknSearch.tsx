import { lazy, memo, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useRuknChrome } from '../../../hooks/useRuknChrome';
import { DeliveryLocationButton } from '../../common/DeliveryLocationButton';
import { choice, enabled, flag, linkUrl, rows, rowText, rowValue, text } from './fields';
import { isProductCategory } from './RuknCategories';

/** The scanner's code (camera, detector, lookup) loads only when the shopper opens it. */
const BarcodeScanner = lazy(() => import('./BarcodeScanner'));

export interface RuknSearchProps {
  data: {
    enabled?: unknown;
    placeholder?: string;
    /** Delivery location bar (Salla's picker; shown only when the store has it on). Default on. */
    show_delivery?: unknown;
    /** Barcode scanner button in the search field. Default on. */
    show_scanner?: unknown;
    /** Quick links under the search: `categories` (default), `custom` or `off`. */
    quick_links_source?: unknown;
    /** "Offers" first among the quick links. Default on. */
    quick_links_offers?: unknown;
    quick_links?: unknown;
    [key: string]: unknown;
  };
}

export interface QuickLink {
  key: string;
  title: string;
  url: string;
}

/** Most quick links shown in the row. */
const QUICK_LINKS_MAX = 10;

/**
 * The quick links row: the merchant's own links, or the store's main
 * categories from Salla, with "Offers" (the store's offers page) first when
 * asked. Rows without a title or link are left out. Exported for tests.
 */
export function quickLinks(
  data: RuknSearchProps['data'],
  categories: { id: unknown; id_?: unknown; name: string; url: string }[] | undefined,
  offersLabel: string
): QuickLink[] {
  const source = choice(data.quick_links_source) || 'categories';
  if (source === 'off') return [];
  const list: QuickLink[] = [];
  if (flag(data.quick_links_offers, true)) list.push({ key: 'offers', title: offersLabel, url: '/offers' });
  if (source === 'custom') {
    rows(data.quick_links).forEach((row, i) => {
      const title = rowText(row, 'quick_links', 'title');
      const url = linkUrl(rowValue(row, 'quick_links', 'url'));
      if (title && url && url !== '#') list.push({ key: `custom-${i}`, title, url });
    });
  } else {
    (categories ?? [])
      .filter((c) => isProductCategory(c as never) && c.name && c.url)
      .forEach((c) => list.push({ key: `cat-${String(c.id)}`, title: c.name, url: c.url }));
  }
  return list.slice(0, QUICK_LINKS_MAX);
}

function BarcodeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <path d="M3 8V5.5A1.5 1.5 0 0 1 4.5 4H7M17 4h2.5A1.5 1.5 0 0 1 21 5.5V8M21 16v2.5a1.5 1.5 0 0 1-1.5 1.5H17M7 20H4.5A1.5 1.5 0 0 1 3 18.5V16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7 8v8M10 8v8M13 8v8M16.5 8v8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * `rukn-search` home block, the top of the home page under the header (home
 * only, so none of it shows on product, cart or account pages):
 * - the delivery location bar: Salla's own picker (`<salla-bullet-delivery>`),
 *   shown only when the store has it on; the place shown is the one Salla
 *   knows, otherwise "Choose delivery location". No device location is asked for;
 * - the wide search field, which opens Salla's search (`search::open`), with
 *   the barcode scanner button (`BarcodeScanner`, loaded on first use);
 * - a row of quick links (the store's main categories or the merchant's links).
 * Styling: `06-brand/rukn-home.scss` (`.rk2-search`), `06-brand/rukn-shop.scss`.
 */
export const RuknSearch = memo(function RuknSearch({ data }: RuknSearchProps) {
  const { t } = useTranslation();
  // Rukn phones show the delivery entry in the header instead (Header.tsx).
  const ruknHeader = useRuknChrome().header;
  const [scanning, setScanning] = useState(false);
  const source = choice(data.quick_links_source) || 'categories';
  const { data: cats, isPending } = useQuery({ ...category.queries.list(), enabled: source === 'categories' });

  if (!enabled(data.enabled)) return null;
  const hint = text(data.placeholder) || t('blocks.rukn.search_placeholder', 'Search');
  const showDelivery = flag(data.show_delivery, true);
  const showScanner = flag(data.show_scanner, true);
  const links = quickLinks(data, cats, t('blocks.rukn.quick_offers', 'Offers'));
  const linksLoading = source === 'categories' && isPending;

  return (
    <div className="container rk2-shopbar">
      {showDelivery && <DeliveryLocationButton className={ruknHeader ? 'rk2-delivery--wide' : ''} />}

      <div className={`rk2-search-wrap${showScanner ? ' has-scanner' : ''}`}>
        <button
          type="button"
          className="rk2-search"
          onClick={() => window.salla?.event?.dispatch('search::open')}
        >
          <svg className="rk2-search__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="rk2-search__hint">{hint}</span>
        </button>
        {showScanner && (
          <button
            type="button"
            className="rk2-search__scan"
            onClick={() => setScanning(true)}
            aria-haspopup="dialog"
            aria-label={t('blocks.rukn.scan_open', 'Scan a product barcode')}
          >
            <BarcodeIcon />
          </button>
        )}
      </div>

      {(links.length > 0 || linksLoading) && (
        <nav className="rk2-quicklinks" aria-label={t('blocks.rukn.quick_links', 'Quick links')}>
          <ul>
            {linksLoading
              ? Array.from({ length: 5 }, (_, i) => (
                  <li key={i} aria-hidden="true">
                    <span className="rk2-quicklinks__skeleton" />
                  </li>
                ))
              : links.map((l) => (
                  <li key={l.key}>
                    <Link to={l.url} className="rk2-quicklinks__link">
                      {l.title}
                    </Link>
                  </li>
                ))}
          </ul>
        </nav>
      )}

      {scanning && (
        <Suspense fallback={null}>
          <BarcodeScanner onClose={() => setScanning(false)} />
        </Suspense>
      )}
    </div>
  );
});
