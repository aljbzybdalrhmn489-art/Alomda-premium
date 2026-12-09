import { memo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageSrcSet, getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { choice, enabled, flag, linkUrl, text } from './fields';
import { RuknOffers } from './RuknOffers';

const WIDTHS = [480, 640, 828, 1080] as const;
/** The card colours the editor offers (`style` / `cards.tone`). */
export const PROMO_TONES = ['royal', 'blush', 'ivory'] as const;
export type PromoTone = (typeof PROMO_TONES)[number];
export const promoTone = (v: unknown): PromoTone => {
  const value = choice(v);
  return (PROMO_TONES as readonly string[]).includes(value) ? (value as PromoTone) : 'royal';
};

export interface PromoContent {
  /** Small line above the title ("Skin care"). */
  eyebrow?: string;
  image?: string;
  mobileImage?: string;
  title?: string;
  subtitle?: string;
  buttonText?: string;
  buttonUrl?: string;
  tone: PromoTone;
}

/**
 * One promotional panel: headline, lead line and pill button on the merchant's
 * colour, their photo on the other side (a separate phone photo when given).
 * Shared by `rukn-promo-banner` (one wide panel) and `rukn-promo-cards`.
 */
export function PromoPanel({
  content,
  className = '',
  sizes,
}: {
  content: PromoContent;
  className?: string;
  sizes: string;
}) {
  const { eyebrow, image, mobileImage, title, subtitle, buttonText, buttonUrl, tone } = content;
  const button = buttonText && buttonUrl && (
    <Link to={buttonUrl} className={`rk2-btn ${tone === 'royal' ? 'rk2-btn--ivory' : 'rk2-btn--royal'}`}>
      <span>{buttonText}</span>
      <i className="sicon-keyboard_arrow_left rk2-btn__arrow" aria-hidden="true" />
    </Link>
  );

  return (
    <div
      className={`rk2-promo rk2-promo--${tone}${image ? '' : ' rk2-promo--text-only'} ${className}`.trim()}
    >
      <div className="rk2-promo__copy">
        {eyebrow && <p className="rk2-promo__eyebrow">{eyebrow}</p>}
        {title && <h2 className="rk2-promo__title">{title}</h2>}
        {subtitle && <p className="rk2-promo__subtitle">{subtitle}</p>}
        {button}
      </div>
      {image && (
        <picture className="rk2-promo__media">
          {mobileImage && (
            <source
              media="(max-width: 767px)"
              srcSet={getCdnImageSrcSet(mobileImage, WIDTHS) || mobileImage}
              sizes={sizes}
            />
          )}
          <img
            src={getCdnImageUrl(image, { width: 828 }) ?? image}
            srcSet={getCdnImageSrcSet(image, WIDTHS)}
            sizes={sizes}
            alt=""
            width={640}
            height={400}
            loading="lazy"
            decoding="async"
          />
        </picture>
      )}
    </div>
  );
}

export interface RuknPromoBannerProps {
  data: {
    enabled?: unknown;
    image?: string;
    mobile_image?: string;
    title?: string;
    subtitle?: string;
    button_text?: string;
    button_url?: unknown;
    style?: unknown;
    eyebrow?: string;
    products_source?: unknown;
    products_category?: unknown;
    products?: unknown;
    products_title?: string;
    products_limit?: number | string;
    products_overlap?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/** The campaign's product sources (`products_source`); `none` is a banner alone. */
const CAMPAIGN_SOURCES = ['category', 'offers', 'best_sellers', 'latest', 'selected'] as const;

/** The editor's `products_source`, or `null` for a banner without products. Exported for tests. */
export function campaignSource(v: unknown): (typeof CAMPAIGN_SOURCES)[number] | null {
  const value = choice(v);
  return (CAMPAIGN_SOURCES as readonly string[]).includes(value)
    ? (value as (typeof CAMPAIGN_SOURCES)[number])
    : null;
}

/**
 * `rukn-promo-banner` home block — a campaign: one wide promotional panel
 * (small line, title, lead line, button, desktop and phone photos, colour) and,
 * when the merchant picks a source, a row of the store's real products under it
 * (a category's, on sale, best sellers, new, or hand-picked), optionally lifted
 * over the panel's lower edge. Every value comes from the theme editor; the
 * products, prices and discounts come from Salla through {@link RuknOffers}.
 * The merchant adds the block as many times as there are campaigns and orders
 * them in the editor. Switched off, or with neither a title nor an image, it
 * renders nothing. Styling: `06-brand/rukn-home.scss` (`.rk2-promo`,
 * `.rk2-campaign`).
 */
export const RuknPromoBanner = memo(function RuknPromoBanner({ data }: RuknPromoBannerProps) {
  const image = text(data.image);
  const title = text(data.title);
  if (!enabled(data.enabled) || (!image && !title)) return null;

  const source = campaignSource(data.products_source);
  const buttonUrl = linkUrl(data.button_url);
  const overlap = !!source && flag(data.products_overlap, true);
  const panel = (
    <div className="container">
      <PromoPanel
        sizes="(min-width: 768px) 45vw, 50vw"
        className={overlap ? 'rk2-promo--lifted' : ''}
        content={{
          eyebrow: text(data.eyebrow),
          image,
          mobileImage: text(data.mobile_image),
          title,
          subtitle: text(data.subtitle),
          buttonText: text(data.button_text),
          buttonUrl,
          tone: promoTone(data.style),
        }}
      />
    </div>
  );
  if (!source) return panel;

  return (
    <div className={`rk2-campaign${overlap ? ' rk2-campaign--overlap' : ''}`}>
      {panel}
      <div className="rk2-campaign__products">
        <RuknOffers
          data={{
            source,
            category: data.products_category,
            products: data.products,
            limit: data.products_limit ?? 8,
            // Lifted over the photo, the panel is the heading: no second title on top of it.
            title: overlap ? undefined : text(data.products_title),
            // '#' also drops the built-in "view all" link, which would sit on the photo.
            display_all_url: overlap ? '#' : data.button_url,
            show_discount: true,
            layout: 'slider',
            position: data.position,
          }}
        />
      </div>
    </div>
  );
});
