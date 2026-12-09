import { memo, type ReactNode } from 'react';
import { text } from './LuxurySectionHeading';

/** Line icons for the service strip, picked by the merchant per item (`icon`). */
const ICONS: Record<string, ReactNode> = {
  authentic: (
    <path d="M12 3l2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 21l-2.6-1.9-3.2.1-1-3L2.6 14.3l1-3-1-3 2.6-1.9 1-3 3.2.1L12 3zm-3.5 9l2.4 2.4 4.6-4.8" />
  ),
  delivery: (
    <path d="M3 6.5h11v9H3zm11 3h3.6l2.9 3.1v2.9H14M7 18.5a1.75 1.75 0 100-3.5 1.75 1.75 0 000 3.5zm10 0a1.75 1.75 0 100-3.5 1.75 1.75 0 000 3.5z" />
  ),
  gift: (
    <path d="M4 10h16v10H4zm-1-3.5h18V10H3zM12 6.5V20M12 6.5S10.8 3 8.6 3.4c-1.7.3-1.6 2.6.2 3.1M12 6.5s1.2-3.5 3.4-3.1c1.7.3 1.6 2.6-.2 3.1" />
  ),
  secure: (
    <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3zm-3 9l2.2 2.2L15.5 10" />
  ),
  consult: (
    <path d="M4.5 5.5h15v10h-8l-4.5 3.5v-3.5H4.5zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" />
  ),
  returns: <path d="M4 12a8 8 0 0113.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 01-13.7 5.6L4 15.3M4 20v-4.7h4.7" />,
};

interface FeatureItem {
  icon?: unknown;
  title?: string;
  text?: string;
}

export interface LuxuryFeaturesProps {
  data: { items?: FeatureItem[]; position?: number; [key: string]: unknown };
}

const iconKey = (v: unknown): string => {
  if (Array.isArray(v)) return iconKey(v[0]);
  if (v && typeof v === 'object') return iconKey((v as { value?: unknown }).value);
  return typeof v === 'string' && v in ICONS ? v : 'authentic';
};

/**
 * `luxury-features` home block — a quiet strip of the store's service promises
 * (icon, short title, one line). Texts are entirely the merchant's: the block
 * ships with no default claims. Two columns on phones, a row from `lg`.
 * Styling: `06-brand/home.scss` (`.rk-features`).
 */
export const LuxuryFeatures = memo(function LuxuryFeatures({ data }: LuxuryFeaturesProps) {
  const items = (data.items ?? []).filter((item) => text(item.title));
  if (!items.length) return null;

  return (
    <div className="container">
      <ul className="rk-features">
        {items.map((item, index) => (
          // A static settings list whose items have no id.
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          <li key={index} className="rk-features__item">
            <span className="rk-features__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {ICONS[iconKey(item.icon)]}
              </svg>
            </span>
            <span className="rk-features__text">
              <span className="rk-features__title">{text(item.title)}</span>
              {text(item.text) && <span className="rk-features__desc">{text(item.text)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
});
