import { memo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { LuxurySectionHeading, linkUrl, text } from './LuxurySectionHeading';

interface BrandEntry {
  logo?: string;
  name?: string;
  url?: unknown;
}

export interface LuxuryBrandsProps {
  data: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    items?: BrandEntry[];
    display_all_url?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/**
 * `luxury-brands` home block — the houses the store carries, curated by the
 * merchant: each a logo (shown monochrome, in colour on hover) or, without
 * one, the name set as a typographic wordmark. Links to the brand's page.
 * The engine's own `brands` block (store brands by picker) stays available.
 * Styling: `06-brand/home.scss` (`.rk-brands`).
 */
export const LuxuryBrands = memo(function LuxuryBrands({ data }: LuxuryBrandsProps) {
  const items = (data.items ?? []).filter((item) => text(item.name) || text(item.logo));
  if (!items.length) return null;

  return (
    <div className="container">
      <LuxurySectionHeading
        eyebrow={text(data.eyebrow)}
        title={text(data.title)}
        subtitle={text(data.subtitle)}
        viewAllUrl={linkUrl(data.display_all_url)}
      />
      <ul className="rk-brands">
        {items.map((item, index) => {
          const logo = text(item.logo);
          const name = text(item.name);
          return (
            // A static settings list whose items have no id.
            // react-doctor-disable-next-line react-doctor/no-array-index-as-key
            <li key={index} className="rk-brands__item">
              <Link to={linkUrl(item.url) ?? '/brands'} className="rk-brands__link" aria-label={name}>
                {logo ? (
                  <img
                    src={getCdnImageUrl(logo, { width: 320 }) ?? logo}
                    alt={name ?? ''}
                    width={160}
                    height={64}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="rk-brands__wordmark">{name}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
