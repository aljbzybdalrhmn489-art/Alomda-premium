import { memo, type ReactNode } from 'react';
import { choice, rowText, rowValue, rows } from './fields';

/** Line icons for the service strip; the merchant picks one per item. */
export const RUKN_FEATURE_ICONS: Record<string, ReactNode> = {
  shield: (
    <>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3z" />
      <path d="M8.8 12l2.2 2.2 4.2-4.4" />
    </>
  ),
  delivery: (
    <>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h3.8l3.2 3.3v2.7h-7" />
      <circle cx="6.5" cy="17" r="1.7" />
      <circle cx="17" cy="17" r="1.7" />
      <path d="M1 9.5h3M1 12h2" />
    </>
  ),
  payment: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 9.5h18M6.5 15h4" />
    </>
  ),
  support: (
    <>
      <path d="M4.5 13.5v-2a7.5 7.5 0 0115 0v2" />
      <rect x="3" y="12.5" width="3.5" height="5.5" rx="1.5" />
      <rect x="17.5" y="12.5" width="3.5" height="5.5" rx="1.5" />
      <path d="M19.3 18c0 1.7-1.6 3-4.3 3h-2" />
    </>
  ),
  gift: (
    <>
      <path d="M4 10h16v10H4zM3 6.5h18V10H3zM12 6.5V20" />
      <path d="M12 6.5S10.8 3 8.6 3.4c-1.7.3-1.6 2.6.2 3.1M12 6.5s1.2-3.5 3.4-3.1c1.7.3 1.6 2.6-.2 3.1" />
    </>
  ),
  returns: (
    <path d="M4 12a8 8 0 0113.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 01-13.7 5.6L4 15.3M4 20v-4.7h4.7" />
  ),
  star: (
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" />
  ),
};

const iconKey = (v: unknown): string => {
  const key = choice(v);
  return key in RUKN_FEATURE_ICONS ? key : 'shield';
};

export interface RuknFeaturesProps {
  data: { items?: unknown; position?: number; [key: string]: unknown };
}

/**
 * `rukn-features` home block — the store's service promises in one white card
 * (gold line icon over a short two-line label, hairline dividers), as in the
 * reference design. Every label is the merchant's: the block ships without
 * default claims, so nothing like "100% original" appears unless they write it.
 * Four across on phones (two on the narrowest), one row everywhere else.
 * Styling: `06-brand/rukn.scss` (`.rk2-features`).
 */
export const RuknFeatures = memo(function RuknFeatures({ data }: RuknFeaturesProps) {
  const items = rows(data.items)
    .map((row) => ({
      icon: iconKey(rowValue(row, 'items', 'icon')),
      title: rowText(row, 'items', 'title'),
      text: rowText(row, 'items', 'text'),
    }))
    .filter((item) => item.title);
  if (!items.length) return null;

  return (
    <div className="container">
      <ul className={`rk2-features rk2-features--${Math.min(items.length, 6)}`}>
        {items.map((item, index) => (
          // A settings list whose rows have no id.
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          <li key={index} className="rk2-features__item">
            <span className="rk2-features__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {RUKN_FEATURE_ICONS[item.icon]}
              </svg>
            </span>
            <span className="rk2-features__title">{item.title}</span>
            {item.text && <span className="rk2-features__text">{item.text}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
});
