import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import {
  TestimonialsCarousel,
  toTestimonials,
  starCount,
  type TestimonialItem,
} from '../../../app/components/common/TestimonialsCarousel';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

const LONG = 'تجربة ممتازة مع المنتج والتوصيل كان سريعًا والتغليف أنيق جدًا. '.repeat(8);
const SHORT = 'ممتاز';

/**
 * jsdom has no layout: a review "overflows" its clamped box when its text is
 * long. Rows are wider than the track so the carousel shows its arrows.
 */
beforeEach(() => {
  Element.prototype.scrollBy = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('testimonial-card__text') && (this.textContent ?? '').length > 200
        ? 400
        : 100;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 168 });
});

afterEach(() => {
  cleanup();
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
});

const view = (items: unknown) =>
  render(<TestimonialsCarousel items={items as TestimonialItem[]} title="Customer reviews" />);
const cards = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('.testimonial-card'));

describe('starCount', () => {
  it.each([
    [5, 5],
    [4.4, 4],
    ['3', 3],
    [9, 5],
    [-2, 0],
    [undefined, 0],
    [null, 0],
    ['abc', 0],
    [Number.NaN, 0],
  ])('%s → %s', (input, expected) => {
    expect(starCount(input)).toBe(expected);
  });
});

describe('toTestimonials', () => {
  it('keeps what the merchant entered, trimmed, in order', () => {
    expect(
      toTestimonials([
        { name: '  ندى ', text: ' رائع ', stars: 5, avatar: ' a.jpg ' },
        { name: 'خالد', text: 'جيد', stars: 3 },
      ])
    ).toEqual([
      { name: 'ندى', text: 'رائع', stars: 5, avatar: 'a.jpg' },
      { name: 'خالد', text: 'جيد', stars: 3, avatar: '' },
    ]);
  });

  it('leaves out entries with neither a text nor a rating, and malformed ones', () => {
    expect(
      toTestimonials([
        { name: 'بلا نص', text: '   ' },
        null,
        'نص',
        42,
        { name: 7, text: { x: 1 }, stars: 'x', avatar: [] },
        { text: 'يبقى' },
        { stars: 4 },
      ])
    ).toEqual([
      { name: '', text: 'يبقى', stars: 0, avatar: '' },
      { name: '', text: '', stars: 4, avatar: '' },
    ]);
  });

  it('is empty for anything that is not a list', () => {
    expect(toTestimonials(undefined)).toEqual([]);
    expect(toTestimonials('reviews')).toEqual([]);
    expect(toTestimonials({ 0: { text: 'x' } })).toEqual([]);
  });
});

describe('TestimonialsCarousel', () => {
  it.each([1, 2, 6])('renders %i card(s), one per review', (count) => {
    const items = Array.from({ length: count }, (_, i) => ({ name: `N${i}`, text: `T${i}`, stars: 5 }));
    const { container } = view(items);
    expect(cards(container)).toHaveLength(count);
    expect(container.querySelector('.scroll-carousel__track')).toBeTruthy();
  });

  it('renders nothing when no entry is a real review', () => {
    const { container } = view([{ name: 'x' }, null, { text: '  ' }]);
    expect(container.firstChild).toBeNull();
  });

  it('shows stars, text, name and photo, and reads the rating as a sentence', () => {
    const { container, getByText } = view([{ name: 'ندى', text: 'رائع', stars: 4, avatar: 'a.jpg' }]);
    const stars = container.querySelector('.testimonial-card__stars') as HTMLElement;
    expect(stars.getAttribute('role')).toBe('img');
    expect(stars.getAttribute('aria-label')).toBe('Rating 4 of 5');
    expect(stars.querySelectorAll('svg.is-on')).toHaveLength(4);
    expect(getByText('رائع').tagName).toBe('BLOCKQUOTE');
    expect(getByText('ندى')).toBeTruthy();
    const photo = container.querySelector('img.testimonial-card__avatar') as HTMLImageElement;
    expect(photo.getAttribute('src')).toBe('a.jpg');
    // The name is right beside it.
    expect(photo.getAttribute('alt')).toBe('');
  });

  it('shows no stars for a missing, zero or invalid rating', () => {
    const { container } = view([
      { name: 'a', text: 'x' },
      { name: 'b', text: 'y', stars: 0 },
      { name: 'c', text: 'z', stars: 'bad' },
    ]);
    expect(container.querySelector('.testimonial-card__stars')).toBeNull();
    expect(cards(container)).toHaveLength(3);
  });

  it('shows the initial when there is no photo, and again when the photo fails to load', () => {
    const { container } = view([
      { name: 'ندى', text: 'رائع' },
      { name: 'خالد', text: 'جيد', avatar: 'broken.jpg' },
    ]);
    const [first, second] = cards(container);
    expect(first.querySelector('.testimonial-card__avatar.is-initial')?.textContent).toBe('ن');
    fireEvent.error(second.querySelector('img') as HTMLImageElement);
    expect(second.querySelector('img')).toBeNull();
    expect(second.querySelector('.testimonial-card__avatar.is-initial')?.textContent).toBe('خ');
  });

  it('shows no person line content without a name or photo, and makes nothing up', () => {
    const { container } = view([{ text: 'رائع', stars: 5 }]);
    const card = cards(container)[0];
    expect(card.querySelector('.testimonial-card__person')).toBeNull();
    expect(card.querySelector('.testimonial-card__avatar')).toBeNull();
    // The footer stays, so the card is as tall as its neighbours.
    expect(card.querySelector('.testimonial-card__foot')).toBeTruthy();
  });

  it('shows the photo alone when only the photo is given', () => {
    const { container } = view([{ text: 'رائع', avatar: 'a.jpg' }]);
    const card = cards(container)[0];
    expect(card.querySelector('img.testimonial-card__avatar')).toBeTruthy();
    expect(card.querySelector('.testimonial-card__name')).toBeNull();
  });

  describe('read more', () => {
    it('offers "Read more" only on a review that does not fit', () => {
      const { container } = view([
        { name: 'a', text: LONG },
        { name: 'b', text: SHORT },
      ]);
      const [long, short] = cards(container);
      const more = long.querySelector('.testimonial-card__more') as HTMLButtonElement;
      expect(more.textContent).toBe('Read more');
      expect(more.getAttribute('aria-expanded')).toBe('false');
      const text = long.querySelector('.testimonial-card__text') as HTMLElement;
      expect(more.getAttribute('aria-controls')).toBe(text.id);
      expect(text.classList.contains('is-clamped')).toBe(true);
      expect(short.querySelector('.testimonial-card__more')).toBeNull();
      // The button's line is kept either way, so the cards line up.
      expect(short.querySelector('.testimonial-card__more-row')).toBeTruthy();
    });

    it('opens that card alone, then closes it again', () => {
      const { container } = view([
        { name: 'a', text: LONG },
        { name: 'b', text: LONG },
        { name: 'c', text: SHORT },
      ]);
      const [first, second, third] = cards(container);
      const more = first.querySelector('.testimonial-card__more') as HTMLButtonElement;

      fireEvent.click(more);
      expect(more.getAttribute('aria-expanded')).toBe('true');
      expect(more.textContent).toBe('Show less');
      expect(first.classList.contains('is-expanded')).toBe(true);
      expect(first.querySelector('.testimonial-card__text')?.classList.contains('is-clamped')).toBe(false);
      for (const other of [second, third]) expect(other.classList.contains('is-expanded')).toBe(false);
      expect(second.querySelector('.testimonial-card__more')?.getAttribute('aria-expanded')).toBe('false');

      fireEvent.click(more);
      expect(more.getAttribute('aria-expanded')).toBe('false');
      expect(more.textContent).toBe('Read more');
      expect(first.classList.contains('is-expanded')).toBe(false);
    });

    it('keeps the whole review in the page while clamped (for screen readers and search)', () => {
      const { container } = view([{ name: 'a', text: LONG }]);
      expect(container.querySelector('.testimonial-card__text')?.textContent).toBe(LONG.trim());
    });

    describe('when the web font arrives after the first measurement', () => {
      /** A stand-in `document.fonts`: still loading until the test says otherwise. */
      function fakeFonts() {
        const target = new EventTarget();
        let resolveReady: () => void = () => {};
        const fonts = Object.assign(target, {
          status: 'loading' as FontFaceSetLoadStatus,
          ready: new Promise<void>((resolve) => {
            resolveReady = resolve;
          }),
        });
        const remove = vi.spyOn(fonts, 'removeEventListener');
        Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
        return {
          remove,
          /** All fonts in: `ready` resolves. */
          async loaded() {
            fonts.status = 'loaded';
            await act(async () => resolveReady());
          },
          /** A later font (another weight) finished loading. */
          loadingDone() {
            act(() => {
              fonts.dispatchEvent(new Event('loadingdone'));
            });
          },
        };
      }

      /** How tall the review's lines are in the font in use (the box itself stays 168). */
      let textHeight = 100;

      beforeEach(() => {
        textHeight = 100;
        Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
          configurable: true,
          get(this: HTMLElement) {
            return this.classList.contains('testimonial-card__text') ? textHeight : 100;
          },
        });
      });

      afterEach(() => {
        delete (document as unknown as Record<string, unknown>).fonts;
      });

      it('measures again once the fonts are ready: a review that now overflows gets "Read more"', async () => {
        const fonts = fakeFonts();
        const { container } = view([{ name: 'a', text: SHORT }]);
        expect(container.querySelector('.testimonial-card__more')).toBeNull();

        textHeight = 220; // the web font sets the same words on more lines
        await fonts.loaded();
        expect(container.querySelector('.testimonial-card__more')?.textContent).toBe('Read more');
        expect(container.querySelector('.testimonial-card__text')?.classList.contains('is-clamped')).toBe(true);
      });

      it('measures again on a later font load, and drops "Read more" when the review now fits', () => {
        const fonts = fakeFonts();
        textHeight = 220;
        const { container } = view([{ name: 'a', text: SHORT }]);
        expect(container.querySelector('.testimonial-card__more')).toBeTruthy();

        textHeight = 150;
        fonts.loadingDone();
        expect(container.querySelector('.testimonial-card__more')).toBeNull();
        expect(container.querySelector('.testimonial-card__text')?.classList.contains('is-clamped')).toBe(false);
      });

      it('stops listening when the card goes, and fonts loading afterwards change nothing', async () => {
        const fonts = fakeFonts();
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { unmount } = view([{ name: 'a', text: SHORT }]);
        unmount();
        expect(fonts.remove).toHaveBeenCalledWith('loadingdone', expect.any(Function));
        textHeight = 220;
        await fonts.loaded();
        fonts.loadingDone();
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
      });

      it('leaves an opened card open when a font loads', async () => {
        const fonts = fakeFonts();
        textHeight = 220;
        const { container } = view([{ name: 'a', text: SHORT }]);
        const more = container.querySelector('.testimonial-card__more') as HTMLButtonElement;
        fireEvent.click(more);
        await fonts.loaded();
        fonts.loadingDone();
        expect(more.getAttribute('aria-expanded')).toBe('true');
        expect(container.querySelector('.testimonial-card')?.classList.contains('is-expanded')).toBe(true);
      });
    });

    it('does not count as dragging the row: the click reaches the button', () => {
      const { container } = view([{ name: 'a', text: LONG }]);
      const more = container.querySelector('.testimonial-card__more') as HTMLButtonElement;
      fireEvent.pointerDown(more, { pointerType: 'mouse', button: 0, clientX: 10 });
      fireEvent.pointerUp(more, { clientX: 10 });
      fireEvent.click(more);
      expect(more.getAttribute('aria-expanded')).toBe('true');
    });
  });
});
