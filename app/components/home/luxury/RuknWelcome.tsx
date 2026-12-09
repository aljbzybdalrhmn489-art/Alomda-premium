import { memo, useCallback, useEffect, useId, useState } from 'react';
import type { CSSProperties, SyntheticEvent } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageSrcSet, getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useUser } from '@salla.sa/twilight-theme-engine/hooks/useUser';
import { ChevronDownIcon, LanguagesIcon, ShoppingBagIcon, UserIcon } from '../../icons';
import { openStoreSwitcher } from '../../../lib/storeSwitchers';
import { linkUrl, text } from './LuxurySectionHeading';

const STAGE_WIDTHS = [480, 640, 828, 1080, 1280] as const;
const SLIDE_MS = 5500;
/** The store's own all-products page (an engine route). */
const PRODUCTS_URL = '/products';
const ACCOUNT_URL = '/account/profile';
/** The recommended upload shape (1200×660); the stage adopts the real photo's shape once it loads. */
const DEFAULT_RATIO = 1200 / 660;
/** Keeps an extreme upload (a tall phone shot, a thin banner) from breaking the composition. */
const clampRatio = (ratio: number) => Math.min(2.4, Math.max(0.9, ratio));
const FOCUS = ['center', 'top', 'bottom', 'start', 'end'] as const;
type Focus = (typeof FOCUS)[number];

/** Dropdown values arrive as `[{ value }]`, `{ value }` or a plain string. */
function readFocus(v: unknown): Focus {
  const first = Array.isArray(v) ? v[0] : v;
  const value = first && typeof first === 'object' ? (first as { value?: unknown }).value : first;
  return (FOCUS as readonly unknown[]).includes(value) ? (value as Focus) : 'center';
}

export interface RuknWelcomeProps {
  data: {
    logo?: string;
    brand_name?: string;
    brand_latin?: string;
    tagline?: string;
    image?: string;
    image_2?: string;
    image_3?: string;
    image_position?: unknown;
    title?: string;
    categories?: unknown;
    categories_text?: string;
    primary_text?: string;
    primary_url?: unknown;
    show_auth?: boolean;
    login_text?: string;
    register_text?: string;
    position?: number;
    priority?: boolean;
    [key: string]: unknown;
  };
}

interface CategoryLink {
  title: string;
  url?: string;
}

/** Collection rows arrive keyed `categories.title` (editor) or `title` (API); accept both. */
function readCategories(value: unknown, fallback: string | undefined): CategoryLink[] {
  if (Array.isArray(value)) {
    const rows = value
      .map((row): CategoryLink | null => {
        if (!row || typeof row !== 'object') return null;
        const r = row as Record<string, unknown>;
        const title = text(r.title ?? r['categories.title']);
        if (!title) return null;
        return { title, url: linkUrl(r.url ?? r['categories.url']) };
      })
      .filter((row): row is CategoryLink => row !== null);
    if (rows.length) return rows;
  }
  return (fallback ?? '')
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((title) => ({ title }));
}

/** Opens Salla's login modal; it also creates the account for a new customer. */
function openAuth() {
  window.salla?.event?.dispatch('login::open');
}

/** The gold lotus mark (the store's emblem), drawn as SVG so it stays sharp at any size. */
function LotusMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const fill = `url(#rkw-gold-${id})`;
  return (
    <svg className={className} viewBox="0 0 120 80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`rkw-gold-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e2b0" />
          <stop offset="0.45" stopColor="#d8b46e" />
          <stop offset="1" stopColor="#a87b3c" />
        </linearGradient>
      </defs>
      {/* Outer petals */}
      <path
        fill={fill}
        d="M8 46c14-4 30 2 40 18l-4 4C35 56 22 50 8 46Zm4 4c9 1 20 6 29 15-12-4-22-8-29-15Z"
      />
      <path
        fill={fill}
        d="M112 46c-14-4-30 2-40 18l4 4c9-12 22-18 36-22Zm-4 4c-9 1-20 6-29 15 12-4 22-8 29-15Z"
      />
      {/* Side petals */}
      <path
        fill={fill}
        d="M30 24c14 6 24 20 26 44l-5 2c-1-20-8-34-21-46Zm5 8c7 8 12 18 14 31-6-9-11-19-14-31Z"
      />
      <path
        fill={fill}
        d="M90 24c-14 6-24 20-26 44l5 2c1-20 8-34 21-46Zm-5 8c-7 8-12 18-14 31 6-9 11-19 14-31Z"
      />
      {/* Centre petal */}
      <path
        fill={fill}
        d="M60 4c12 14 16 34 4 66h-8C44 38 48 18 60 4Zm0 9c-7 12-8 28-1 50h2c7-22 6-38-1-50Z"
      />
      <path fill={fill} d="M38 72h44l-3 3H41Z" />
    </svg>
  );
}

/**
 * `rukn-welcome` home block — the store's welcome screen: emblem and name,
 * a product photo stage (up to three photos, rotating), the headline, the
 * store's categories, and three actions: shop (the products page), log in
 * and create an account (both open Salla's login modal, which also signs up
 * new customers). A logged-in customer gets a link to their account instead.
 *
 * Every text, photo and link comes from the theme editor (twilight.json);
 * the block renders nothing fake: no photo means no stage, no categories
 * means no category line. Mobile first; side by side from 1024px.
 * Styling: `06-brand/welcome.scss` (`.rk-welcome`).
 */
export const RuknWelcome = memo(function RuknWelcome({ data }: RuknWelcomeProps) {
  const { store } = useTwilight();
  const { t, languageName } = useTranslation();
  const { isLoggedIn } = useUser();
  const eager = Boolean(data.priority) || (data.position ?? 99) <= 1;

  const logo = text(data.logo);
  const brandName = text(data.brand_name) ?? store?.name;
  const brandLatin = text(data.brand_latin);
  const tagline = text(data.tagline);
  const title = text(data.title);
  const categories = readCategories(data.categories, text(data.categories_text));
  const images = [data.image, data.image_2, data.image_3]
    .map(text)
    .filter((src): src is string => Boolean(src));
  const primaryText = text(data.primary_text) ?? t('blocks.home.welcome_shop_now', 'Shop now');
  const primaryUrl = linkUrl(data.primary_url) ?? PRODUCTS_URL;
  const showAuth = data.show_auth !== false;
  const loginText = text(data.login_text) ?? t('blocks.header.login', 'Login');
  const registerText =
    text(data.register_text) ?? t('blocks.home.welcome_register', 'Create a new account');
  const showLanguage = Boolean(store?.settings?.is_multilingual);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = images.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % count), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  // The stage takes the first photo's own shape, so it is shown whole rather
  // than squeezed into a fixed box. The SSR render uses the recommended shape.
  const [ratio, setRatio] = useState(DEFAULT_RATIO);
  const readRatio = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth && img.naturalHeight) {
      setRatio(clampRatio(img.naturalWidth / img.naturalHeight));
    }
  }, []);
  const onFirstLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => readRatio(event.currentTarget),
    [readRatio]
  );
  const focus = readFocus(data.image_position);

  const pause = useCallback(() => setPaused(true), []);
  const resume = useCallback(() => setPaused(false), []);

  return (
    <div className="rk-welcome">
      {/* Decoration: silk folds with gold edges, a gold arch, soft lights. */}
      <span className="rk-welcome__glow" aria-hidden="true" />
      <span className="rk-welcome__arch" aria-hidden="true" />
      <svg
        className="rk-welcome__silk rk-welcome__silk--top"
        viewBox="0 0 400 260"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path className="rk-welcome__silk-fold" d="M0 0h260C190 40 120 70 70 140 45 175 22 215 0 260Z" />
        <path className="rk-welcome__silk-fold rk-welcome__silk-fold--deep" d="M0 0h150C100 40 55 90 0 170Z" />
        <path className="rk-welcome__silk-line" d="M262 0C190 42 118 74 70 142 44 178 22 218 0 262" />
      </svg>
      <svg
        className="rk-welcome__silk rk-welcome__silk--bottom"
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path className="rk-welcome__silk-fold" d="M0 70C120 110 260 105 400 20V120H0Z" />
        <path
          className="rk-welcome__silk-fold rk-welcome__silk-fold--deep"
          d="M0 100C140 120 280 110 400 60V120H0Z"
        />
        <path className="rk-welcome__silk-line" d="M0 68C120 108 260 103 400 18" />
      </svg>

      <div className="container rk-welcome__inner">
        {showLanguage && (
          <div className="rk-welcome__bar">
            <button
              type="button"
              className="rk-welcome__lang"
              onClick={() => openStoreSwitcher('language')}
              aria-label={t('blocks.header.change_language', 'Change language')}
            >
              <LanguagesIcon className="rk-welcome__lang-icon" aria-hidden="true" />
              <span>{languageName}</span>
              <ChevronDownIcon className="rk-welcome__lang-chevron" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="rk-welcome__brand">
          {logo ? (
            <img
              className="rk-welcome__logo rk-welcome__logo--image"
              src={getCdnImageUrl(logo, { width: 320 }) ?? logo}
              alt=""
              width={160}
              height={106}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
            />
          ) : (
            <LotusMark className="rk-welcome__logo" />
          )}
          {brandName && <p className="rk-welcome__name">{brandName}</p>}
          {brandLatin && (
            <p className="rk-welcome__latin" lang="en" dir="ltr">
              {brandLatin}
            </p>
          )}
          {tagline && (
            <p className="rk-welcome__tagline">
              <span className="rk-welcome__tagline-rule" aria-hidden="true" />
              <span>{tagline}</span>
              <span className="rk-welcome__tagline-rule" aria-hidden="true" />
            </p>
          )}
        </div>

        {count > 0 && (
          <div
            className={`rk-welcome__stage rk-welcome__stage--focus-${focus}`}
            style={{ '--rkw-ratio': ratio.toFixed(4) } as CSSProperties}
            onMouseEnter={pause}
            onMouseLeave={resume}
            onFocus={pause}
            onBlur={resume}
          >
            <div className="rk-welcome__slides">
              {images.map((src, i) => (
                <img
                  key={`${i}-${src}`}
                  ref={i === 0 ? readRatio : undefined}
                  onLoad={i === 0 ? onFirstLoad : undefined}
                  className={`rk-welcome__img${i === active ? ' is-active' : ''}`}
                  src={getCdnImageUrl(src, { width: 1080 }) ?? src}
                  srcSet={getCdnImageSrcSet(src, STAGE_WIDTHS)}
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  alt={i === active ? (title ?? brandName ?? '') : ''}
                  aria-hidden={i === active ? undefined : true}
                  width={1200}
                  height={660}
                  loading={eager && i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={eager && i === 0 ? 'high' : 'auto'}
                  decoding={eager && i === 0 ? 'sync' : 'async'}
                />
              ))}
            </div>
            {count > 1 && (
              <div className="rk-welcome__dots">
                {images.map((src, i) => (
                  <button
                    key={`${i}-${src}`}
                    type="button"
                    className={`rk-welcome__dot${i === active ? ' is-active' : ''}`}
                    aria-label={`${t('blocks.home.slider_page', 'Slide')} ${i + 1}`}
                    aria-current={i === active ? 'true' : undefined}
                    onClick={() => setActive(i)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="rk-welcome__copy">
          {/* h2: the page's h1 is the store name in the header. */}
          {title && <h2 className="rk-welcome__title">{title}</h2>}
          {categories.length > 0 && (
            <ul className="rk-welcome__cats">
              {categories.map((cat, i) => (
                <li key={`${i}-${cat.title}`} className="rk-welcome__cat">
                  {cat.url ? <Link to={cat.url}>{cat.title}</Link> : <span>{cat.title}</span>}
                </li>
              ))}
            </ul>
          )}

          <div className="rk-welcome__actions">
            <Link to={primaryUrl} className="rk-welcome__btn rk-welcome__btn--gold">
              <ShoppingBagIcon className="rk-welcome__btn-icon" aria-hidden="true" />
              <span>{primaryText}</span>
            </Link>
            {showAuth &&
              (isLoggedIn ? (
                <Link to={ACCOUNT_URL} className="rk-welcome__btn rk-welcome__btn--outline">
                  <UserIcon className="rk-welcome__btn-icon" aria-hidden="true" />
                  <span>{t('common.titles.my_account', 'My account')}</span>
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className="rk-welcome__btn rk-welcome__btn--outline"
                    onClick={openAuth}
                  >
                    <UserIcon className="rk-welcome__btn-icon" aria-hidden="true" />
                    <span>{loginText}</span>
                  </button>
                  <button type="button" className="rk-welcome__register" onClick={openAuth}>
                    <span>{registerText}</span>
                    <ChevronDownIcon className="rk-welcome__register-chevron" aria-hidden="true" />
                  </button>
                </>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
});
