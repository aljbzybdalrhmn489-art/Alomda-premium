import type { ReactNode } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

export interface LuxurySectionHeadingProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  /** "View all" target; hidden when empty or `#`. */
  viewAllUrl?: string;
  /** `center` for editorial sections, `start` when sharing the row with controls. */
  align?: 'center' | 'start';
  children?: ReactNode;
}

/**
 * Shared heading for the luxury home blocks: a small champagne eyebrow with a
 * hairline, a display title, an optional lead line and a quiet "view all" link.
 * Renders nothing when every text is empty. Styling: `06-brand/home.scss`.
 */
export function LuxurySectionHeading({
  eyebrow,
  title,
  subtitle,
  viewAllUrl,
  align = 'center',
  children,
}: LuxurySectionHeadingProps) {
  const { t } = useTranslation();
  const hasLink = Boolean(viewAllUrl && viewAllUrl !== '#');
  if (!eyebrow && !title && !subtitle && !hasLink && !children) return null;

  return (
    <div className={`rk-heading rk-heading--${align}`}>
      <div className="rk-heading__text">
        {eyebrow && <span className="rk-eyebrow">{eyebrow}</span>}
        {title && <h2 className="rk-heading__title">{title}</h2>}
        {subtitle && <p className="rk-heading__subtitle">{subtitle}</p>}
      </div>
      {(hasLink || children) && (
        <div className="rk-heading__aside">
          {children}
          {hasLink && (
            <Link to={viewAllUrl as string} className="rk-link-arrow">
              {t('blocks.home.display_all', 'View All')}
              <i className="sicon-arrow-left" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** A dashboard text value: blank strings count as unset. */
export const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

/** A dashboard link value (`variable-list` arrives as a URL string, or an object with `url`). */
/**
 * Only links a visitor can safely follow: store paths (`/…`, `#…`, `?…`) and
 * `http(s)`, `mailto:`, `tel:` addresses. Anything else a merchant might paste
 * (`javascript:`, `data:` …) is dropped, so the button simply isn't shown.
 */
const SAFE_URL = /^(?:[/#?]|https?:\/\/|mailto:|tel:)/i;
const safe = (url: string): string | undefined => {
  const trimmed = url.trim();
  return trimmed && SAFE_URL.test(trimmed) && !trimmed.startsWith('//') ? trimmed : undefined;
};

export const linkUrl = (value: unknown): string | undefined => {
  if (typeof value === 'string') return safe(value);
  if (value && typeof value === 'object') {
    const url = (value as { url?: unknown; value?: unknown }).url;
    return typeof url === 'string' ? safe(url) : undefined;
  }
  return undefined;
};
