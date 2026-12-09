import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { getCdnImageSrcSet, getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useMotionAllowed } from '../../../hooks/useMotionAllowed';
import { choice, enabled, flag, linkUrl, rowText, rowValue, rows } from './fields';

const WIDTHS = [480, 640, 828, 1080, 1280, 1600, 1920] as const;

interface Slide {
  image?: string;
  mobileImage?: string;
  title?: string;
  subtitle?: string;
  buttonText?: string;
  buttonUrl?: string;
}

export interface RuknHeroProps {
  data: {
    slides?: unknown;
    autoplay?: unknown;
    interval?: number | string;
    text_tone?: unknown;
    position?: number;
    priority?: boolean;
    [key: string]: unknown;
  };
}

/** How long autoplay stays paused after the visitor last touched the banner. */
const TOUCH_RESUME_MS = 6000;

export const readSlides = (value: unknown): Slide[] =>
  rows(value)
    // A slide the merchant switched off stays in the editor but not on the page.
    .filter((row) => enabled(rowValue(row, 'slides', 'enabled')))
    .map((row) => ({
      image: rowText(row, 'slides', 'image'),
      mobileImage: rowText(row, 'slides', 'mobile_image'),
      title: rowText(row, 'slides', 'title'),
      subtitle: rowText(row, 'slides', 'subtitle'),
      buttonText: rowText(row, 'slides', 'button_text'),
      buttonUrl: linkUrl(rowValue(row, 'slides', 'button_url')),
    }))
    // A slide needs a picture or a headline; an empty row is skipped, not faked.
    .filter((s) => s.image || s.title);

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Seconds per slide from the editor (3–15), about 5 when unset. */
export const slideInterval = (v: unknown) => {
  const n = Number(v);
  return (Number.isFinite(n) && n > 0 ? Math.min(15, Math.max(3, n)) : 5) * 1000;
};

/**
 * `rukn-hero` home block — the opening banner of the Rukn Rawai Al Khaleej
 * home page: full-width promotional slides (photo, headline, lead line, gold
 * "shop" pill) with dots and optional autoplay. Every image, text and link is
 * the merchant's, from the theme editor; with no slide the block renders
 * nothing. A native scroll-snap track (no slider library): swipe on phones,
 * dots everywhere. Styling: `06-brand/rukn.scss` (`.rk2-hero`).
 */
export const RuknHero = memo(function RuknHero({ data }: RuknHeroProps) {
  const { t } = useTranslation();
  const slides = readSlides(data.slides);
  const trackRef = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const pausedRef = useRef(false);
  const touchedAtRef = useRef(0);
  // Live: turning reduced motion on mid-visit stops the timer.
  const motionAllowed = useMotionAllowed();
  const eager = Boolean(data.priority) || (data.position ?? 99) <= 1;
  const tone = choice(data.text_tone) === 'light' ? ' rk2-hero--light' : '';
  const autoplay = flag(data.autoplay, true) && slides.length > 1 && motionAllowed;
  const interval = slideInterval(data.interval);

  const goTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rtl = getComputedStyle(track).direction === 'rtl';
    track.scrollTo({
      left: (rtl ? -1 : 1) * index * track.clientWidth,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  // The lit dot follows the track, however it was scrolled (swipe, dot, autoplay).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      const width = track.clientWidth || 1;
      setActive(Math.round(Math.abs(track.scrollLeft) / width));
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => track.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => {
      if (pausedRef.current || document.hidden) return;
      // A swipe, a tap on a dot or reading on a phone: wait until the hand has been off a while.
      if (Date.now() - touchedAtRef.current < TOUCH_RESUME_MS) return;
      const track = trackRef.current;
      if (!track) return;
      const current = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth || 1));
      goTo((current + 1) % slides.length);
    }, interval);
    return () => window.clearInterval(timer);
  }, [autoplay, interval, slides.length, goTo]);

  if (!slides.length) return null;

  const pause = () => {
    pausedRef.current = true;
  };
  const resume = () => {
    pausedRef.current = false;
  };
  const touched = () => {
    touchedAtRef.current = Date.now();
  };

  return (
    <div className={`rk2-hero${tone}`}>
      <div
        className="rk2-hero__frame"
        onPointerEnter={pause}
        onPointerLeave={resume}
        onFocus={pause}
        onBlur={resume}
        onTouchStart={touched}
        onTouchEnd={touched}
      >
        <ul ref={trackRef} className="rk2-hero__track">
          {slides.map((slide, index) => {
            const first = index === 0;
            const load = first && eager;
            return (
              // A settings list whose rows have no id.
              // react-doctor-disable-next-line react-doctor/no-array-index-as-key
              <li
                key={index}
                className="rk2-hero__slide"
                aria-roledescription="slide"
                aria-label={`${index + 1} / ${slides.length}`}
              >
                {slide.image ? (
                  <picture className="rk2-hero__media">
                    {slide.mobileImage && (
                      <source
                        media="(max-width: 767px)"
                        srcSet={getCdnImageSrcSet(slide.mobileImage, WIDTHS) || slide.mobileImage}
                        sizes="100vw"
                      />
                    )}
                    <img
                      src={getCdnImageUrl(slide.image, { width: 1280 }) ?? slide.image}
                      srcSet={getCdnImageSrcSet(slide.image, WIDTHS)}
                      sizes="100vw"
                      alt={slide.title ?? ''}
                      width={1600}
                      height={700}
                      loading={load ? 'eager' : 'lazy'}
                      fetchPriority={load ? 'high' : 'auto'}
                      decoding={load ? 'sync' : 'async'}
                    />
                  </picture>
                ) : (
                  <span className="rk2-hero__media rk2-hero__media--empty" aria-hidden="true" />
                )}
                {(slide.title || slide.subtitle || slide.buttonText) && (
                  <div className="rk2-hero__copy">
                    {/* h2: the page's h1 is the store name in the header. */}
                    {slide.title && <h2 className="rk2-hero__title">{slide.title}</h2>}
                    {slide.subtitle && <p className="rk2-hero__subtitle">{slide.subtitle}</p>}
                    {slide.buttonText && slide.buttonUrl && (
                      <Link to={slide.buttonUrl} className="rk2-btn rk2-btn--gold">
                        <span>{slide.buttonText}</span>
                        <i className="sicon-keyboard_arrow_left rk2-btn__arrow" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {slides.length > 1 && (
          <div className="rk2-hero__dots">
            {slides.map((_, index) => (
              <button
                // react-doctor-disable-next-line react-doctor/no-array-index-as-key
                key={index}
                type="button"
                className={`rk2-hero__dot${index === active ? ' is-active' : ''}`}
                aria-label={`${t('blocks.home.slider_page', 'Slide')} ${index + 1}`}
                aria-current={index === active ? 'true' : undefined}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
