import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import { ScrollCarousel, slidesPerPage } from '../../../app/components/common/ScrollCarousel';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

const measured = ['scrollWidth', 'clientWidth', 'scrollLeft', 'offsetWidth'] as const;

/** Every element measures as a row of this shape: slides 100 wide and no gap in jsdom. */
function layout(sizes: { scrollWidth: number; clientWidth: number; scrollLeft?: number }) {
  const values = { offsetWidth: 100, scrollLeft: 0, ...sizes };
  for (const key of measured) {
    Object.defineProperty(HTMLElement.prototype, key, {
      configurable: true,
      get: () => values[key],
      set: () => {},
    });
  }
}

afterEach(() => {
  cleanup();
  for (const key of measured) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
  document.documentElement.dir = '';
  document.documentElement.style.direction = '';
  vi.restoreAllMocks();
});

const slides = (count: number) =>
  Array.from({ length: count }, (_, index) => <div key={index}>{index}</div>);

function carousel(count = 8, heading?: React.ReactNode) {
  return render(
    <ScrollCarousel prevLabel="Previous" nextLabel="Next" heading={heading}>
      {slides(count)}
    </ScrollCarousel>
  );
}

/** Renders a row partway along in `dir` and returns the `left` each arrow scrolls by. */
function arrowScroll(dir: 'ltr' | 'rtl') {
  document.documentElement.dir = dir;
  document.documentElement.style.direction = dir;
  layout({ scrollWidth: 800, clientWidth: 400, scrollLeft: dir === 'rtl' ? -200 : 200 });
  const scrollBy = vi.fn();
  Element.prototype.scrollBy = scrollBy as unknown as typeof Element.prototype.scrollBy;
  const { getByLabelText } = carousel();
  fireEvent.click(getByLabelText('Previous'));
  fireEvent.click(getByLabelText('Next'));
  return scrollBy.mock.calls.map(([options]) => (options as ScrollToOptions).left);
}

describe('slidesPerPage', () => {
  it('counts the slides that fit whole, gap included', () => {
    expect(slidesPerPage(1260, 24, 321)).toBe(4);
    expect(slidesPerPage(1260, 24, 428)).toBe(3);
  });

  it('is always at least one', () => {
    expect(slidesPerPage(300, 12, 342)).toBe(1);
  });
});

describe('ScrollCarousel arrows', () => {
  it('page back then forward in LTR (towards smaller, then larger scrollLeft)', () => {
    expect(arrowScroll('ltr')).toEqual([-400, 400]);
  });

  it('page back then forward in RTL (towards larger, then smaller scrollLeft)', () => {
    expect(arrowScroll('rtl')).toEqual([400, -400]);
  });

  it('are disabled at each end of the row', () => {
    layout({ scrollWidth: 800, clientWidth: 400, scrollLeft: 0 });
    const start = carousel();
    expect((start.getByLabelText('Previous') as HTMLButtonElement).disabled).toBe(true);
    expect((start.getByLabelText('Next') as HTMLButtonElement).disabled).toBe(false);
    start.unmount();

    layout({ scrollWidth: 800, clientWidth: 400, scrollLeft: 400 });
    const end = carousel();
    expect((end.getByLabelText('Previous') as HTMLButtonElement).disabled).toBe(false);
    expect((end.getByLabelText('Next') as HTMLButtonElement).disabled).toBe(true);
  });

  it('do not exist when every slide fits', () => {
    layout({ scrollWidth: 400, clientWidth: 400 });
    const { queryByLabelText, container } = carousel(3);
    expect(queryByLabelText('Next')).toBeNull();
    expect(container.querySelector('.scroll-carousel__nav')).toBeNull();
  });
});

describe('ScrollCarousel count', () => {
  it('names the slides in view and how many there are', () => {
    layout({ scrollWidth: 800, clientWidth: 400 });
    const { container } = carousel();
    expect(container.querySelector('.scroll-carousel__count')?.textContent).toBe('1–4 of 8');
  });

  it('follows the scroll position, and the last page ends on the last slide', () => {
    layout({ scrollWidth: 800, clientWidth: 400, scrollLeft: -400 });
    const { container } = carousel();
    expect(container.querySelector('.scroll-carousel__count')?.textContent).toBe('5–8 of 8');
  });

  it('names one slide on its own when only one fits', () => {
    layout({ scrollWidth: 800, clientWidth: 100 });
    const { container } = carousel();
    expect(container.querySelector('.scroll-carousel__count')?.textContent).toBe('1 of 8');
  });
});

describe('ScrollCarousel autoplay', () => {
  const INTERVAL = 5000;

  /** The visitor's reduced-motion preference (the shared setup says "matches" to every query). */
  function motionPreference(reduce: boolean) {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: reduce && query.includes('reduce'),
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
  }

  /** Slides like product cards: a link and an "add to cart" button in each. */
  const cardSlides = (count: number) =>
    Array.from({ length: count }, (_, index) => (
      <div key={index} className="slide">
        <a href={`#product-${index}`}>Product {index}</a>
        <button type="button">Add {index}</button>
      </div>
    ));

  function autoCarousel(count = 8, { reduceMotion = false, autoPlay = true } = {}) {
    motionPreference(reduceMotion);
    layout({ scrollWidth: 800, clientWidth: 400 });
    const scrollBy = vi.fn();
    Element.prototype.scrollBy = scrollBy as unknown as typeof Element.prototype.scrollBy;
    Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
    const view = render(
      <ScrollCarousel prevLabel="Previous" nextLabel="Next" autoPlay={autoPlay}>
        {cardSlides(count)}
      </ScrollCarousel>
    );
    const track = view.container.querySelector('.scroll-carousel__track') as HTMLElement;
    const root = view.container.querySelector('.scroll-carousel') as HTMLElement;
    /** How many times the timer moved the row (arrow presses are cleared first). */
    const ticks = () => scrollBy.mock.calls.length;
    return { ...view, track, root, scrollBy, ticks };
  }

  /** A finger from (x, y) through each later point, then lifted. */
  function swipe(target: HTMLElement, ...points: Array<[number, number]>) {
    const [first, ...rest] = points;
    const at = ([clientX, clientY]: [number, number]) => ({ touches: [{ clientX, clientY }] });
    fireEvent.pointerDown(target, { pointerType: 'touch', button: 0, clientX: first[0], clientY: first[1] });
    fireEvent.touchStart(target, at(first));
    for (const point of rest) fireEvent.touchMove(target, at(point));
    fireEvent.touchEnd(target, { touches: [] });
  }

  /** The timer still moves the row (`true`) or autoplay has stopped for good (`false`). */
  function stillPlaying(ticks: () => number) {
    const before = ticks();
    advance(2);
    return ticks() > before;
  }

  /** Lets the interval fire `n` times. */
  const advance = (n = 1) => act(() => vi.advanceTimersByTime(INTERVAL * n));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('moves the row on a timer', () => {
    const { ticks } = autoCarousel();
    advance(2);
    expect(ticks()).toBe(2);
  });

  it('has a pause button (arrows bar and phone dots line) and no motion button without autoPlay', () => {
    const { getAllByLabelText, container, unmount } = autoCarousel();
    expect(getAllByLabelText('Pause slideshow')).toHaveLength(2);
    expect(container.querySelector('.scroll-carousel__nav .scroll-carousel__motion--nav')).toBeTruthy();
    expect(container.querySelector('.scroll-carousel__dots-bar .scroll-carousel__motion--dots')).toBeTruthy();
    unmount();

    const plain = carousel();
    expect(plain.queryByLabelText('Pause slideshow')).toBeNull();
    expect(plain.container.querySelector('.scroll-carousel__motion')).toBeNull();
    expect(plain.container.querySelector('.scroll-carousel__dots-bar')).toBeNull();
  });

  it('pause stops the timer and play starts it again', () => {
    const { getAllByLabelText, ticks } = autoCarousel();
    fireEvent.pointerDown(getAllByLabelText('Pause slideshow')[0]);
    fireEvent.click(getAllByLabelText('Pause slideshow')[0]);
    advance(3);
    expect(ticks()).toBe(0);

    const play = getAllByLabelText('Play slideshow');
    expect(play).toHaveLength(2);
    fireEvent.pointerDown(play[1]);
    fireEvent.click(play[1]);
    advance();
    expect(ticks()).toBe(1);
  });

  it('stops for good once the visitor uses an arrow', () => {
    const { getByLabelText, getAllByLabelText, scrollBy, ticks } = autoCarousel();
    fireEvent.click(getByLabelText('Next'));
    scrollBy.mockClear();
    advance(4);
    expect(ticks()).toBe(0);
    expect(getAllByLabelText('Play slideshow')).toHaveLength(2);
  });

  it('stops for good on the previous arrow too', () => {
    const { getByLabelText, track, ticks } = autoCarousel();
    // Partway along, so "Previous" is enabled (it is disabled at the start).
    layout({ scrollWidth: 800, clientWidth: 400, scrollLeft: 200 });
    fireEvent.scroll(track);
    expect((getByLabelText('Previous') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(getByLabelText('Previous'));
    expect(stillPlaying(ticks)).toBe(false);
  });

  it('keeps playing on a pointer down alone (touch, mouse or pen)', () => {
    const { track, ticks } = autoCarousel();
    for (const pointerType of ['touch', 'mouse', 'pen']) {
      fireEvent.pointerDown(track, { pointerType, button: 0, clientX: 200, clientY: 100 });
      fireEvent.pointerUp(track, { pointerType, button: 0, clientX: 200, clientY: 100 });
    }
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('keeps playing on a tap or click of a link or button in a slide', () => {
    const { getByText, ticks } = autoCarousel();
    const link = getByText('Product 0');
    const button = getByText('Add 1');
    for (const target of [link, button]) {
      fireEvent.pointerDown(target, { pointerType: 'mouse', button: 0, clientX: 150, clientY: 80 });
      fireEvent.pointerUp(target, { pointerType: 'mouse', button: 0, clientX: 150, clientY: 80 });
      fireEvent.click(target);
    }
    swipe(link, [150, 80], [152, 81]); // a finger tap with a little jitter
    fireEvent.click(link);
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('keeps playing while the page is scrolled up or down over the row by touch', () => {
    const { track, ticks } = autoCarousel();
    swipe(track, [200, 300], [204, 260], [212, 180], [230, 60]); // mostly vertical, drifting sideways later
    swipe(track, [200, 100], [198, 140], [196, 300]);
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('keeps playing on a finger movement under the swipe threshold', () => {
    const { track, ticks } = autoCarousel();
    swipe(track, [200, 100], [206, 102], [191, 99]);
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('stops for good on a sideways touch swipe, in LTR and RTL', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      document.documentElement.dir = dir;
      document.documentElement.style.direction = dir;
      const { track, ticks, getAllByLabelText, unmount } = autoCarousel();
      // Towards the next slide: leftwards in LTR, rightwards in RTL.
      const towardsNext = dir === 'rtl' ? 1 : -1;
      swipe(track, [200, 100], [200 + towardsNext * 30, 104], [200 + towardsNext * 120, 110]);
      expect(stillPlaying(ticks)).toBe(false);
      expect(getAllByLabelText('Play slideshow')).toHaveLength(2);
      unmount();
    }
  });

  it('stops for good on a swipe back the other way too', () => {
    const { track, ticks } = autoCarousel();
    swipe(track, [100, 100], [140, 98], [260, 96]);
    expect(stillPlaying(ticks)).toBe(false);
  });

  it('stops for good on a mouse drag of the row, not on a click', () => {
    const { track, ticks } = autoCarousel();
    fireEvent.pointerDown(track, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerMove(track, { clientX: 202 }); // under the drag threshold: still a click
    fireEvent.pointerUp(track, { clientX: 202 });
    expect(stillPlaying(ticks)).toBe(true);

    fireEvent.pointerDown(track, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerMove(track, { clientX: 120 });
    fireEvent.pointerUp(track, { clientX: 120 });
    expect(stillPlaying(ticks)).toBe(false);
  });

  it('stops for good on a dot', () => {
    const { container, ticks } = autoCarousel();
    fireEvent.click(container.querySelector('.carousel-dots__dot') as HTMLElement);
    advance(4);
    expect(ticks()).toBe(0);
  });

  it('keeps playing on a click between the dots on their line', () => {
    const { container, ticks } = autoCarousel();
    fireEvent.click(container.querySelector('.scroll-carousel__dots-bar') as HTMLElement);
    fireEvent.click(container.querySelector('.carousel-dots') as HTMLElement);
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('stops for good on a sideways wheel scroll, not on a vertical or mostly vertical one', () => {
    const { track, ticks } = autoCarousel();
    fireEvent.wheel(track, { deltaY: 120, deltaX: 0 });
    fireEvent.wheel(track, { deltaY: 100, deltaX: 12 });
    advance();
    expect(ticks()).toBe(1);
    fireEvent.wheel(track, { deltaX: 60, deltaY: 4 });
    advance(3);
    expect(ticks()).toBe(1);
  });

  it('the pause / play button itself never counts as taking over', () => {
    const { getAllByLabelText, ticks } = autoCarousel();
    const pause = getAllByLabelText('Pause slideshow')[1];
    fireEvent.pointerDown(pause, { pointerType: 'touch' });
    fireEvent.click(pause);
    fireEvent.click(getAllByLabelText('Play slideshow')[1]);
    expect(stillPlaying(ticks)).toBe(true);
  });

  it('without autoPlay: no timer, no motion button, and arrows, swipes and drags work as before', () => {
    const { track, container, getByLabelText, scrollBy, ticks } = autoCarousel(8, { autoPlay: false });
    advance(3);
    expect(ticks()).toBe(0);
    fireEvent.click(getByLabelText('Next'));
    expect(scrollBy).toHaveBeenCalledTimes(1);
    swipe(track, [200, 100], [100, 100]);
    fireEvent.pointerDown(track, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerMove(track, { clientX: 120 });
    expect(track.className).toContain('is-dragging');
    fireEvent.pointerUp(track, { clientX: 120 });
    expect(container.querySelector('.scroll-carousel__motion')).toBeNull();
    expect(container.querySelector('.scroll-carousel__dots-bar')).toBeNull();
    expect(container.querySelector('.carousel-dots')).toBeTruthy();
  });

  it('only waits while hovered or focused, then carries on', () => {
    const { root, ticks } = autoCarousel();
    fireEvent.mouseEnter(root);
    advance(2);
    expect(ticks()).toBe(0);
    fireEvent.mouseLeave(root);
    advance();
    expect(ticks()).toBe(1);

    fireEvent.focus(root);
    advance(2);
    expect(ticks()).toBe(1);
    fireEvent.blur(root);
    advance();
    expect(ticks()).toBe(2);
  });

  it('never runs, and shows no motion button, with reduced motion', () => {
    const { queryByLabelText, ticks } = autoCarousel(8, { reduceMotion: true });
    advance(3);
    expect(ticks()).toBe(0);
    expect(queryByLabelText('Pause slideshow')).toBeNull();
  });

  it('shows no motion button when every slide fits', () => {
    motionPreference(false);
    layout({ scrollWidth: 400, clientWidth: 400 });
    const { queryByLabelText } = render(
      <ScrollCarousel prevLabel="Previous" nextLabel="Next" autoPlay>
        {slides(3)}
      </ScrollCarousel>
    );
    expect(queryByLabelText('Pause slideshow')).toBeNull();
  });

  it('keeps the arrows RTL-aware with autoplay on', () => {
    document.documentElement.dir = 'rtl';
    document.documentElement.style.direction = 'rtl';
    const { getByLabelText, scrollBy } = autoCarousel();
    fireEvent.click(getByLabelText('Next'));
    expect((scrollBy.mock.calls[0][0] as ScrollToOptions).left).toBe(-400);
  });
});

describe('ScrollCarousel layout', () => {
  it('puts the arrows on the title line when there is a heading', () => {
    layout({ scrollWidth: 800, clientWidth: 400 });
    const { container, getByText } = carousel(8, <h2>Title</h2>);
    const head = container.querySelector('.scroll-carousel__head') as HTMLElement;
    expect(head.contains(getByText('Title'))).toBe(true);
    expect(head.querySelector('.scroll-carousel__nav')).toBeTruthy();
    expect(container.querySelector('.scroll-carousel__foot')).toBeNull();
  });

  it('puts the arrows under the row without one', () => {
    layout({ scrollWidth: 800, clientWidth: 400 });
    const { container } = carousel();
    expect(container.querySelector('.scroll-carousel__head')).toBeNull();
    expect(container.querySelector('.scroll-carousel__foot .scroll-carousel__nav')).toBeTruthy();
  });

  it('has no progress bar', () => {
    layout({ scrollWidth: 800, clientWidth: 400 });
    const { container } = carousel();
    expect(container.querySelector('[class*="progress"]')).toBeNull();
  });

  it('keeps the title in place but hides the arrows until the row is measured', () => {
    const observers: unknown[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: unknown) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      }
    );
    layout({ scrollWidth: 800, clientWidth: 400 });
    const { container } = carousel(8, <h2>Title</h2>);
    expect(observers).toHaveLength(1);
    expect(container.querySelector('.scroll-carousel__nav')?.classList.contains('invisible')).toBe(
      true
    );
    vi.unstubAllGlobals();
  });
});
