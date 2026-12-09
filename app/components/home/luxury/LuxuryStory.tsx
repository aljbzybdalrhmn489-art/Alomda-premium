import { memo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { linkUrl, text } from './LuxurySectionHeading';

export interface LuxuryStoryProps {
  data: {
    image?: string;
    eyebrow?: string;
    title?: string;
    text?: string;
    button_text?: string;
    button_url?: unknown;
    image_side?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

const side = (v: unknown): 'start' | 'end' => {
  const value = Array.isArray(v) ? v[0] : v;
  const scalar =
    value && typeof value === 'object' ? (value as { value?: unknown }).value : value;
  return scalar === 'end' ? 'end' : 'start';
};

/**
 * `luxury-story` home block — an editorial split: a large photo beside the
 * store's story or a featured ritual (eyebrow, title, paragraph, one link) on a
 * velvet panel. `image_side` puts the photo first or last in reading order.
 * Styling: `06-brand/home.scss` (`.rk-story`).
 */
export const LuxuryStory = memo(function LuxuryStory({ data }: LuxuryStoryProps) {
  const image = text(data.image);
  const title = text(data.title);
  const body = text(data.text);
  if (!image && !title && !body) return null;

  const eyebrow = text(data.eyebrow);
  const buttonText = text(data.button_text);
  const buttonUrl = linkUrl(data.button_url);

  return (
    <div className="container">
      <div className={`rk-story rk-story--image-${side(data.image_side)}`}>
        <div className="rk-story__media">
          {image && (
            <img
              src={getCdnImageUrl(image, { width: 1080 }) ?? image}
              alt=""
              width={900}
              height={1000}
              loading="lazy"
              decoding="async"
            />
          )}
        </div>
        <div className="rk-story__panel">
          {eyebrow && <span className="rk-eyebrow rk-story__eyebrow">{eyebrow}</span>}
          {title && <h2 className="rk-story__title">{title}</h2>}
          {body && <p className="rk-story__text">{body}</p>}
          {buttonText && buttonUrl && (
            <Link to={buttonUrl} className="rk-btn rk-btn--light">
              {buttonText}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
});
