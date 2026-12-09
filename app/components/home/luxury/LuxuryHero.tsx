import { memo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageSrcSet, getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { linkUrl, text } from './LuxurySectionHeading';

const HERO_WIDTHS = [480, 640, 828, 1080, 1280, 1600] as const;

export interface LuxuryHeroProps {
  data: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    image?: string;
    mobile_image?: string;
    accent_image?: string;
    primary_text?: string;
    primary_url?: unknown;
    secondary_text?: string;
    secondary_url?: unknown;
    position?: number;
    priority?: boolean;
    [key: string]: unknown;
  };
}

/**
 * `luxury-hero` home block — the store's editorial opening: a text column
 * (eyebrow, display title, lead, two calls to action) beside an arched photo
 * with an optional small accent photo. The merchant sets every text and image
 * in the theme editor. Without a photo the arch shows a velvet/rose gradient
 * with the store monogram, so nothing fake stands in for real imagery.
 * Phones: photo first, then the text with full-width buttons.
 * Styling: `06-brand/home.scss` (`.rk-hero`).
 */
export const LuxuryHero = memo(function LuxuryHero({ data }: LuxuryHeroProps) {
  const { store } = useTwilight();
  const eager = Boolean(data.priority) || (data.position ?? 99) <= 1;

  const eyebrow = text(data.eyebrow);
  const title = text(data.title) ?? store?.name;
  const subtitle = text(data.subtitle);
  const image = text(data.image);
  const mobileImage = text(data.mobile_image);
  const accent = text(data.accent_image);
  const primaryText = text(data.primary_text);
  const primaryUrl = linkUrl(data.primary_url);
  const secondaryText = text(data.secondary_text);
  const secondaryUrl = linkUrl(data.secondary_url);
  const monogram = (store?.name || 'R').trim().charAt(0);

  return (
    <div className="rk-hero">
      <div className="container rk-hero__inner">
        <div className="rk-hero__copy">
          {eyebrow && <span className="rk-eyebrow rk-hero__eyebrow">{eyebrow}</span>}
          {/* h2: the page's h1 is the store name in the header. */}
          {title && <h2 className="rk-hero__title">{title}</h2>}
          {subtitle && <p className="rk-hero__subtitle">{subtitle}</p>}
          {((primaryText && primaryUrl) || (secondaryText && secondaryUrl)) && (
            <div className="rk-hero__actions">
              {primaryText && primaryUrl && (
                <Link to={primaryUrl} className="rk-btn rk-btn--solid">
                  {primaryText}
                </Link>
              )}
              {secondaryText && secondaryUrl && (
                <Link to={secondaryUrl} className="rk-btn rk-btn--ghost">
                  {secondaryText}
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="rk-hero__media">
          <div className="rk-hero__arch">
            {image ? (
              <picture>
                {mobileImage && (
                  <source
                    media="(max-width: 767px)"
                    srcSet={getCdnImageSrcSet(mobileImage, HERO_WIDTHS)}
                    sizes="100vw"
                  />
                )}
                <img
                  className="rk-hero__img"
                  src={getCdnImageUrl(image, { width: 1080 }) ?? image}
                  srcSet={getCdnImageSrcSet(image, HERO_WIDTHS)}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  alt={title ?? ''}
                  width={900}
                  height={1100}
                  loading={eager ? 'eager' : 'lazy'}
                  fetchPriority={eager ? 'high' : 'auto'}
                  decoding={eager ? 'sync' : 'async'}
                />
              </picture>
            ) : (
              <span className="rk-hero__placeholder" aria-hidden="true">
                {monogram}
              </span>
            )}
          </div>
          {accent && (
            <div className="rk-hero__accent">
              <img
                src={getCdnImageUrl(accent, { width: 400 }) ?? accent}
                alt=""
                width={240}
                height={300}
                loading="lazy"
                decoding="async"
              />
            </div>
          )}
          <span className="rk-hero__ring" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
});
