import { act } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { RuknSplash } from '../../../app/components/layout/RuknSplash';
import {
  SPLASH_DISMISS_CLASS,
  SPLASH_LIVE_CLASS,
  SPLASH_OFF_CLASS,
  SPLASH_SEEN_KEY,
  SPLASH_TIMING,
} from '../../../app/lib/splash';
import { fakeImages, runBoot, TO_LIVE } from '../../stubs/splashBoot';

const IMG = 'https://cdn.salla.test/splash.webp';
const twilight = vi.hoisted(() => ({
  theme: { settings: {} as Record<string, unknown> },
  settings: {} as Record<string, unknown>,
}));
const app = vi.hoisted(() => ({ native: false }));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => twilight,
}));
vi.mock('@salla.sa/twilight-theme-engine/native-app', () => ({
  isNativeApp: () => app.native,
}));

const html = document.documentElement;
let root: Root | undefined;
let container: HTMLElement;

function setReducedMotion(reduced: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('reduced-motion') ? reduced : true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

/**
 * What a browser does: server HTML, the inline script (the artwork "downloads"
 * in `artDelay` ms), then React hydrates it. Hydration comes first here; then,
 * with the artwork ready at once, the frame that paints it starts its clock.
 */
async function loadPage({
  artDelay = 0,
  beforeHydrate,
}: { artDelay?: number | 'error'; beforeHydrate?: () => void } = {}) {
  container = document.createElement('div');
  container.innerHTML = renderToString(<RuknSplash />);
  document.body.appendChild(container);
  fakeImages(artDelay);
  runBoot(container.querySelector('script')?.getAttribute('data-art') ?? null);
  beforeHydrate?.();
  await act(async () => {
    root = hydrateRoot(container, <RuknSplash />);
  });
  await act(async () => vi.advanceTimersByTimeAsync(TO_LIVE));
}

const splash = () => container.querySelector('.rk-splash');
const advance = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  html.classList.remove(SPLASH_OFF_CLASS, SPLASH_DISMISS_CLASS, SPLASH_LIVE_CLASS);
  twilight.theme.settings = { rukn_splash_image: IMG };
  twilight.settings = {};
  app.native = false;
  setReducedMotion(false);
  // The first-paint mark reads as "just now".
  vi.spyOn(performance, 'getEntriesByName').mockImplementation(
    () => [{ startTime: performance.now() }] as unknown as PerformanceEntryList
  );
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  container?.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RuknSplash, server HTML', () => {
  it('draws the artwork with the page, hidden from assistive tech, with its style and boot script', () => {
    const out = renderToString(<RuknSplash />);
    const box = document.createElement('div');
    box.innerHTML = out;
    const el = box.querySelector('.rk-splash') as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    // The artwork, whole, plus its blurred copy for the sides: decorative, painted as soon as
    // ready, and lazy so a skipped visit never downloads it.
    const imgs = [...el.querySelectorAll('img')];
    expect(imgs.map((i) => [i.className, i.getAttribute('src'), i.getAttribute('alt'), i.getAttribute('loading'), i.getAttribute('decoding')])).toEqual([
      ['rk-splash__fill', IMG, '', 'lazy', 'sync'],
      ['rk-splash__art', IMG, '', 'lazy', 'sync'],
    ]);
    expect(el.textContent).toBe('');
    // Its CSS is inlined with it (empty here: tests do not compile SCSS; the file is checked in tests/lib/splash.test.ts).
    expect(box.querySelector('style')).not.toBeNull();
    expect(box.querySelector('script')?.getAttribute('data-art')).toBe(IMG);
    expect(box.querySelector('script')?.textContent).toContain(SPLASH_SEEN_KEY);
    // Without JavaScript nothing would remove it, so it is never drawn then.
    expect(out).toContain('<noscript><style>.rk-splash{display:none!important}</style></noscript>');
    // The boot script comes first, so it applies before the splash is drawn.
    expect(out.indexOf('<script')).toBeLessThan(out.indexOf('class="rk-splash'));
  });

  it('draws nothing without uploaded artwork, when switched off, or for the Salla app', () => {
    twilight.theme.settings = {};
    expect(renderToString(<RuknSplash />)).toBe('');
    twilight.theme.settings = { rukn_splash_image: IMG, rukn_splash: false };
    expect(renderToString(<RuknSplash />)).toBe('');
    twilight.theme.settings = { rukn_splash_image: IMG };
    twilight.settings = { jitsu: { context: { extra: { headers: { 's-app-os': 'ios' } } } } };
    expect(renderToString(<RuknSplash />)).toBe('');
  });
});

describe('RuknSplash, in the browser', () => {
  it('first visit: shows for the same fixed time from the artwork’s paint, then is removed and leaves nothing behind', async () => {
    await loadPage();
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(true);
    // A store ready at once does not cut it short…
    await advance(SPLASH_TIMING.gone - 1);
    expect(splash()).not.toBeNull();
    // …and it is removed as the CSS fade ends.
    await advance(1);
    expect(splash()).toBeNull();
    expect(container.querySelector('style, script, noscript')).toBeNull();
    expect([...html.classList].filter((c) => c.startsWith('rk-splash'))).toEqual([]);
  });

  it('never leaves before its artwork has appeared: a slower download moves the whole showing later', async () => {
    await loadPage({ artDelay: 600 });
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(false);
    await advance(600);
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(true);
    await advance(SPLASH_TIMING.gone - 1);
    expect(splash()).not.toBeNull();
    await advance(1);
    expect(splash()).toBeNull();
  });

  it('an artwork too slow to arrive: no empty screen held over the store', async () => {
    await loadPage({ artDelay: 5000 });
    // loadPage already let TO_LIVE pass since the request.
    await advance(SPLASH_TIMING.artDeadline - TO_LIVE);
    expect(html.classList.contains(SPLASH_DISMISS_CLASS)).toBe(true);
    await advance(SPLASH_TIMING.dismissFade);
    expect(splash()).toBeNull();
  });

  it('an artwork that fails to load: skipped at once, the store shown', async () => {
    // The download fails 10 ms in; by the frame after, it is already gone and cleaned up.
    await loadPage({ artDelay: 'error' });
    expect(splash()).toBeNull();
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(false);
    expect(html.classList.contains(SPLASH_OFF_CLASS)).toBe(false);
  });

  it('reduced motion: a shorter still screen', async () => {
    setReducedMotion(true);
    await loadPage();
    await advance(SPLASH_TIMING.goneReduced - 1);
    expect(splash()).not.toBeNull();
    await advance(1);
    expect(splash()).toBeNull();
  });

  it('a store ready before the artwork was painted waits for that frame before timing it', async () => {
    container = document.createElement('div');
    container.innerHTML = renderToString(<RuknSplash />);
    document.body.appendChild(container);
    fakeImages(0);
    runBoot(IMG);
    await act(async () => {
      root = hydrateRoot(container, <RuknSplash />);
    });
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(false);
    await advance(TO_LIVE);
    expect(html.classList.contains(SPLASH_LIVE_CLASS)).toBe(true);
    await advance(SPLASH_TIMING.gone - 1);
    expect(splash()).not.toBeNull();
    await advance(1);
    expect(splash()).toBeNull();
  });

  it('a store slow to become ready is not held: past its time it is simply removed', async () => {
    vi.mocked(performance.getEntriesByName).mockImplementation(
      () => [{ startTime: performance.now() - 2500 }] as unknown as PerformanceEntryList
    );
    await loadPage();
    await advance(1);
    expect(splash()).toBeNull();
  });

  it('reload or another page in the same session: skipped before it is drawn', async () => {
    sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    container = document.createElement('div');
    container.innerHTML = renderToString(<RuknSplash />);
    document.body.appendChild(container);
    const images = fakeImages(0);
    runBoot(IMG);
    expect(html.classList.contains(SPLASH_OFF_CLASS)).toBe(true);
    expect(images).toHaveLength(0);
    await act(async () => {
      root = hydrateRoot(container, <RuknSplash />);
    });
    await advance(1);
    expect(splash()).toBeNull();
    // Its marker class is cleaned up once it is gone.
    expect(html.classList.contains(SPLASH_OFF_CLASS)).toBe(false);
  });

  it('a touch or click before hydration fades it at once', async () => {
    await loadPage({ beforeHydrate: () => window.dispatchEvent(new Event('pointerdown')) });
    expect(html.classList.contains(SPLASH_DISMISS_CLASS)).toBe(true);
    await advance(SPLASH_TIMING.dismissFade);
    expect(splash()).toBeNull();
  });

  it('a touch after hydration cuts it short too', async () => {
    await loadPage();
    await advance(100);
    window.dispatchEvent(new Event('pointerdown'));
    await advance(SPLASH_TIMING.dismissFade);
    expect(splash()).toBeNull();
  });

  it('stops watching the page once it is gone (no observer or timer left running)', async () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    await loadPage();
    await advance(SPLASH_TIMING.gone);
    expect(splash()).toBeNull();
    expect(disconnect).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('inside the Salla app (known only once the SDK loads): removed at once', async () => {
    app.native = true;
    await loadPage();
    await advance(0);
    expect(splash()).toBeNull();
  });

  it('never comes back: a later mount inside the running store (client navigation) draws nothing', () => {
    const { container: later } = render(<RuknSplash />);
    expect(later.innerHTML).toBe('');
  });

  it('a page React rebuilds after a failed hydration: draws nothing and clears what the splash left on <html>', () => {
    html.classList.add(SPLASH_LIVE_CLASS, SPLASH_DISMISS_CLASS);
    const { container: rebuilt } = render(<RuknSplash />);
    expect(rebuilt.innerHTML).toBe('');
    expect([...html.classList].filter((c) => c.startsWith('rk-splash'))).toEqual([]);
  });
});
