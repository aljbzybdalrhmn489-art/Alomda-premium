import { useState } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { brandHref, type BrandLike } from '../../lib/brands';

/**
 * One store brand as a white logo card that opens the brand's page. The logo
 * is the brand's own image from Salla (its CDN copy at the card's size); a
 * brand without one, or whose image fails to load, shows its name instead, so
 * a card is never empty or broken. Styling: `06-brand/rukn-brands.scss`.
 */
export function BrandTile({
  brand,
  width = 240,
  eager = false,
}: {
  brand: BrandLike;
  /** CDN width of the logo (the 2x copy is twice that). */
  width?: number;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const logo = brand.logo && !broken ? brand.logo : '';
  return (
    <Link to={brandHref(brand)} className="rk2-brand-tile" aria-label={brand.name} preload={false}>
      {logo ? (
        <img
          src={getCdnImageUrl(logo, { width }) ?? logo}
          srcSet={`${getCdnImageUrl(logo, { width }) ?? logo} 1x, ${getCdnImageUrl(logo, { width: width * 2 }) ?? logo} 2x`}
          alt={brand.name}
          width={160}
          height={96}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="rk2-brand-tile__name">{brand.name}</span>
      )}
    </Link>
  );
}
