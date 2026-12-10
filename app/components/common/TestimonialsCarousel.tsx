import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { QuoteIcon, StarIcon } from '../icons';
import { ScrollCarousel } from './ScrollCarousel';

export interface TestimonialItem {
  avatar?: string;
  name?: string;
  text?: string;
  stars?: number;
}

const MAX_STARS = 5;
const STAR_POSITIONS = Array.from({ length: MAX_STARS }, (_, position) => position + 1);

/** A review as the cards show it: every field cleaned up, nothing added. */
export interface Testimonial {
  avatar: string;
  name: string;
  text: string;
  stars: number;
}

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** A rating from the editor as a whole number of stars, 0 to 5 (0 when missing or not a number). */
export function starCount(value: unknown): number {
  const n = Math.round(Number(value ?? 0));
  return Number.isFinite(n) ? Math.max(0, Math.min(MAX_STARS, n)) : 0;
}

/**
 * The block's items as cards: fields trimmed, the rating kept to 0–5, and
 * entries with neither a text nor a rating (empty rows, malformed values)
 * left out rather than shown as blank cards. Nothing is made up: a missing
 * name, photo or rating stays missing. Exported for tests.
 */
export function toTestimonials(items: unknown): Testimonial[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Record<string, unknown>;
    const review = {
      avatar: clean(raw.avatar),
      name: clean(raw.name),
      text: clean(raw.text),
      stars: starCount(raw.stars),
    };
    return review.text || review.stars ? [review] : [];
  });
}

function TestimonialCard({ item }: { item: Testimonial }) {
  const { t } = useTranslation();
  const textId = useId();
  const textRef = useRef<HTMLQuoteElement>(null);
  // Whether the clamped text hides some of the review (measured in the browser).
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    let active = true;
    const measure = () => {
      if (active) setOverflows(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    // The box keeps its clamped height whatever the font, so a web font that
    // arrives after this first measurement (`display=swap`) changes how much of
    // the review is hidden without resizing anything the observer below sees.
    const fonts = typeof document === 'undefined' ? undefined : document.fonts;
    if (fonts && fonts.status !== 'loaded') fonts.ready.then(measure, () => {});
    fonts?.addEventListener?.('loadingdone', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      active = false;
      observer?.disconnect();
      fonts?.removeEventListener?.('loadingdone', measure);
    };
  }, [expanded, item.text]);

  const showAvatar = !!item.avatar && !avatarFailed;
  const initial = item.name.charAt(0);

  return (
    <figure className={`testimonial-card${expanded ? ' is-expanded' : ''}`}>
      <div className="testimonial-card__head">
        {item.stars > 0 && (
          <span
            className="testimonial-card__stars"
            role="img"
            aria-label={`${t('blocks.home.rating', 'Rating')} ${item.stars} ${t('blocks.home.count_of', 'of')} ${MAX_STARS}`}
          >
            {STAR_POSITIONS.map((position) => (
              <StarIcon
                key={position}
                className={position <= item.stars ? 'is-on' : undefined}
                aria-hidden="true"
              />
            ))}
          </span>
        )}
        <QuoteIcon className="testimonial-card__quote" aria-hidden="true" />
      </div>

      <blockquote
        ref={textRef}
        id={textId}
        className={`testimonial-card__text${overflows && !expanded ? ' is-clamped' : ''}`}
      >
        {item.text}
      </blockquote>

      {/* Always there, so a card's height doesn't jump when the button arrives. */}
      <div className="testimonial-card__more-row">
        {(overflows || expanded) && (
          <button
            type="button"
            className="testimonial-card__more"
            aria-expanded={expanded}
            aria-controls={textId}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? t('blocks.home.read_less', 'Show less')
              : t('blocks.home.read_more', 'Read more')}
          </button>
        )}
      </div>

      <div className="testimonial-card__foot">
        {(item.name || showAvatar) && (
          <figcaption className="testimonial-card__person">
            {showAvatar ? (
              // The name is written beside it: the photo itself says nothing more.
              <img
                className="testimonial-card__avatar"
                src={item.avatar}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              initial && (
                <span className="testimonial-card__avatar is-initial" aria-hidden="true">
                  {initial}
                </span>
              )
            )}
            {item.name && <b className="testimonial-card__name">{item.name}</b>}
          </figcaption>
        )}
      </div>
    </figure>
  );
}

export interface TestimonialsCarouselProps {
  items: TestimonialItem[];
  title: string;
  description?: string;
}

/**
 * Customer reviews as whole cards in the shared {@link ScrollCarousel}: three in
 * the container on desktop, two on tablets, one and a peek on phones, with the
 * arrows beside the title and none at all when every review fits. A short row
 * sits centred instead of stretching. Every card in a row has the same height:
 * the review is clamped to a fixed number of lines, with "Read more" opening
 * that one card in place. Shows exactly what the merchant entered (see
 * {@link toTestimonials}). Used by the `custom-testimonials` home block
 * ({@link CustomTestimonials}). Styling: `04-components/home-blocks.scss`
 * (`.s-testimonials` / `.testimonial-card`), Rukn look in `06-brand/rukn-home.scss`.
 */
export function TestimonialsCarousel({ items, title, description }: TestimonialsCarouselProps) {
  const { t } = useTranslation();
  const reviews = toTestimonials(items);

  if (!reviews.length) return null;

  return (
    <div className="s-testimonials container">
      <ScrollCarousel
        heading={
          <>
            <h2 className="s-testimonials__title">{title}</h2>
            {description && <p className="s-testimonials__desc">{description}</p>}
          </>
        }
        prevLabel={t('blocks.home.reviews_prev', 'Previous')}
        nextLabel={t('blocks.home.reviews_next', 'Next')}
      >
        {reviews.map((item, index) => (
          // A static settings list whose items have no id: see
          // .react-doctor/false-positives.md.
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          <TestimonialCard key={`${index}-${item.name}`} item={item} />
        ))}
      </ScrollCarousel>
    </div>
  );
}
