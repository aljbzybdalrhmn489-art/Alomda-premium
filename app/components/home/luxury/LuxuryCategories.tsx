import { memo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { LuxurySectionHeading, linkUrl, text } from './LuxurySectionHeading';

interface CategoryTile {
  image?: string;
  title?: string;
  caption?: string;
  url?: unknown;
}

export interface LuxuryCategoriesProps {
  data: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    items?: CategoryTile[];
    position?: number;
    [key: string]: unknown;
  };
}

/**
 * `luxury-categories` home block — "shop by category": arched photo tiles with
 * the category name and an optional caption, each linking to a category (or any
 * link) the merchant picks. A swipeable row on phones, a grid from `md`.
 * Styling: `06-brand/home.scss` (`.rk-cats`).
 */
export const LuxuryCategories = memo(function LuxuryCategories({ data }: LuxuryCategoriesProps) {
  const items = (data.items ?? []).filter((item) => text(item.title) || text(item.image));
  if (!items.length) return null;

  return (
    <div className="container rk-cats">
      <LuxurySectionHeading
        eyebrow={text(data.eyebrow)}
        title={text(data.title)}
        subtitle={text(data.subtitle)}
      />
      <ul className={`rk-cats__list rk-cats__list--${Math.min(items.length, 6)}`}>
        {items.map((item, index) => {
          const image = text(item.image);
          const title = text(item.title);
          const caption = text(item.caption);
          return (
            // A static settings list whose items have no id.
            // react-doctor-disable-next-line react-doctor/no-array-index-as-key
            <li key={index} className="rk-cats__item">
              <Link to={linkUrl(item.url) ?? '#'} className="rk-cats__link">
                <span className="rk-cats__media">
                  {image ? (
                    <img
                      src={getCdnImageUrl(image, { width: 480 }) ?? image}
                      srcSet={`${getCdnImageUrl(image, { width: 480 }) ?? image} 1x, ${getCdnImageUrl(image, { width: 828 }) ?? image} 2x`}
                      alt=""
                      width={360}
                      height={450}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="rk-cats__placeholder" aria-hidden="true">
                      {title?.charAt(0)}
                    </span>
                  )}
                </span>
                {title && <span className="rk-cats__name">{title}</span>}
                {caption && <span className="rk-cats__caption">{caption}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
