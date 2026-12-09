import type { ReactNode } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

/** A small gold laurel sprig beside centred headings (decorative). */
function Sprig({ flip }: { flip?: boolean }) {
  return (
    <svg
      className={`rk2-heading__sprig${flip ? ' rk2-heading__sprig--flip' : ''}`}
      viewBox="0 0 64 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="M2 18h34" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path
        d="M36 18c6-1 11-5 14-11M42 15c-1-4 1-8 5-10-1 4-2 7-5 10zM47 11c1-4 5-6 9-6-2 3-5 5-9 6zM40 17c3-3 7-4 11-3-3 2-7 3-11 3z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface RuknHeadingProps {
  title?: string;
  /** `center`: sprigs either side (categories), the icon after the title. `start`: title + icon at start, "view all" at end. */
  align?: 'center' | 'start';
  icon?: ReactNode;
  viewAllUrl?: string;
  /** The heading level; `h1` when the heading names the page (the categories page). */
  as?: 'h1' | 'h2';
}

/** Section heading for the `rukn-*` blocks. Renders nothing without a title or link. */
export function RuknHeading({
  title,
  align = 'center',
  icon,
  viewAllUrl,
  as: Title = 'h2',
}: RuknHeadingProps) {
  const { t } = useTranslation();
  const hasLink = Boolean(viewAllUrl && viewAllUrl !== '#');
  if (!title && !hasLink) return null;

  if (align === 'center') {
    return (
      <div className="rk2-heading rk2-heading--center">
        <Sprig />
        {title && <Title className="rk2-heading__title">{title}</Title>}
        {icon && (
          <span className="rk2-heading__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <Sprig flip />
      </div>
    );
  }

  return (
    <div className="rk2-heading rk2-heading--start">
      <div className="rk2-heading__main">
        {icon && (
          <span className="rk2-heading__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        {title && <h2 className="rk2-heading__title">{title}</h2>}
      </div>
      {hasLink && (
        <Link to={viewAllUrl as string} className="rk2-heading__link">
          {t('blocks.home.display_all', 'View All')}
          <i className="sicon-keyboard_arrow_left" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
