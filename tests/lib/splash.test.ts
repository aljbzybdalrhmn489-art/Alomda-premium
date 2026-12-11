import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  requestedByApp,
  safeImageUrl,
  splashConfig,
  splashRemaining,
  SPLASH_BOOT_SCRIPT,
  SPLASH_DISMISS_CLASS,
  SPLASH_IMAGE_WIDTH,
  SPLASH_LIVE_CLASS,
  SPLASH_OFF_CLASS,
  SPLASH_SEEN_KEY,
  SPLASH_TIMING,
} from '../../app/lib/splash';
import manifest from '../../twilight.json';
import { fakeImages, runBoot, TO_LIVE } from '../stubs/splashBoot';

const IMG = 'https://cdn.salla.test/splash.webp';

describe('safeImageUrl', () => {
  it('takes https, protocol-relative and same-site paths (the local preview uploads)', () => {
    expect(safeImageUrl(IMG)).toBe(IMG);
    expect(safeImageUrl('  //cdn.salla.test/a.png ')).toBe('//cdn.salla.test/a.png');
    expect(safeImageUrl('/__twilight/preview/image/abc.png')).toBe('/__twilight/preview/image/abc.png');
  });

  it('refuses anything that could break out of url("…") or is not an image address', () => {
    for (const bad of [
      'javascript:alert(1)',
      'data:image/png;base64,AAA',
      'https://x.test/a.png") , url(evil',
      "https://x.test/a'.png",
      'https://x.test/a b.png',
      'https://x.test/a\\b.png',
      'relative/a.png',
      '',
      null,
      42,
    ]) {
      expect(safeImageUrl(bad), String(bad)).toBeUndefined();
    }
  });
});

describe('splashConfig', () => {
  it('shows only once the merchant uploads the artwork, on by default', () => {
    expect(splashConfig({ settings: {} }).enabled).toBe(false);
    expect(splashConfig({ settings: undefined }).enabled).toBe(false);
    expect(splashConfig({ settings: { rukn_splash_image: IMG } })).toEqual({ enabled: true, image: IMG });
    expect(splashConfig({ settings: { rukn_splash_image: IMG, rukn_splash: true } }).enabled).toBe(true);
  });

  it('can be switched off', () => {
    expect(splashConfig({ settings: { rukn_splash_image: IMG, rukn_splash: false } })).toEqual({
      enabled: false,
      image: undefined,
    });
  });

  it('belongs to the Rukn look only: a classic store is untouched', () => {
    expect(splashConfig({ settings: { rukn_splash_image: IMG, header_style: 'classic' } }).enabled).toBe(false);
    expect(splashConfig({ settings: { rukn_splash_image: IMG, header_layout: 'default' } }).enabled).toBe(false);
    expect(splashConfig({ settings: { rukn_splash_image: IMG, header_style: 'rukn' } }).enabled).toBe(true);
  });

  it('is skipped inside the Salla app, which has its own splash', () => {
    expect(splashConfig({ settings: { rukn_splash_image: IMG }, inApp: true }).enabled).toBe(false);
  });

  it("asks Salla's CDN for a phone-sized copy in the best format, never enlarged or reshaped", () => {
    const upload = 'https://cdn.salla.sa/abc/splash.png';
    const { image } = splashConfig({ settings: { rukn_splash_image: upload } });
    expect(image).toBe(
      `https://cdn.salla.sa/cdn-cgi/image/fit=scale-down,onerror=redirect,format=auto,width=${SPLASH_IMAGE_WIDTH}/abc/splash.png`
    );
    // The local preview's own uploads are used as they are.
    expect(splashConfig({ settings: { rukn_splash_image: '/__twilight/preview/image/a.png' } }).image).toBe(
      '/__twilight/preview/image/a.png'
    );
  });

  it('ignores an unsafe image value', () => {
    expect(splashConfig({ settings: { rukn_splash_image: 'javascript:x' } }).enabled).toBe(false);
  });
});

describe('requestedByApp', () => {
  const ctx = (os?: string) => ({ jitsu: { context: { extra: { headers: os ? { 's-app-os': os } : {} } } } });
  it('reads the s-app-os header the app sends', () => {
    expect(requestedByApp(ctx('ios'))).toBe(true);
    expect(requestedByApp(ctx('Android'))).toBe(true);
    expect(requestedByApp(ctx('browser'))).toBe(false);
    expect(requestedByApp(ctx())).toBe(false);
    expect(requestedByApp(undefined)).toBe(false);
  });
});

describe("splashRemaining (from the artwork's paint)", () => {
  it('the same showing on every device: whole until 1.4s, gone at 1.8s', () => {
    expect(splashRemaining(0, false)).toBe(1800);
    expect(splashRemaining(500, false)).toBe(1300);
    expect(splashRemaining(1800, false)).toBe(0);
    expect(splashRemaining(5000, false)).toBe(0);
  });

  it('with reduced motion, a shorter still screen', () => {
    expect(splashRemaining(0, true)).toBe(1200);
    expect(splashRemaining(1500, true)).toBe(0);
  });

  it('timings stay within the brief: on screen 1.2 to 1.8 seconds, the artwork seen before it fades', () => {
    expect(SPLASH_TIMING.gone).toBeLessThanOrEqual(1800);
    expect(SPLASH_TIMING.goneReduced).toBeGreaterThanOrEqual(1200);
    expect(SPLASH_TIMING.autoOut).toBeGreaterThanOrEqual(1000);
    expect(SPLASH_TIMING.artDeadline).toBeLessThanOrEqual(1000);
  });
});

describe('the boot script (runs before the first paint)', () => {
  const html = document.documentElement;
  const has = (c: string) => html.classList.contains(c);
  let el: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    html.classList.remove(SPLASH_OFF_CLASS, SPLASH_DISMISS_CLASS, SPLASH_LIVE_CLASS);
    // The splash element the script works for (server HTML).
    el = document.createElement('div');
    el.className = 'rk-splash';
    document.body.appendChild(el);
  });
  afterEach(() => {
    el.remove();
    window.dispatchEvent(new Event('pointerdown')); // drop listeners a test left behind
    html.classList.remove(SPLASH_OFF_CLASS, SPLASH_DISMISS_CLASS, SPLASH_LIVE_CLASS);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('first page of the visit: shows, marks the session as seen, and downloads the artwork at high priority', async () => {
    const images = fakeImages(200);
    runBoot('/a.png');
    expect(has(SPLASH_OFF_CLASS)).toBe(false);
    expect(sessionStorage.getItem(SPLASH_SEEN_KEY)).toBe('1');
    expect(images).toEqual([expect.objectContaining({ src: '/a.png', fetchPriority: 'high' })]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(has(SPLASH_DISMISS_CLASS)).toBe(false);
  });

  it('starts its clock only once the artwork is painted (downloaded, then a frame drawn)', async () => {
    fakeImages(0);
    runBoot();
    expect(has(SPLASH_LIVE_CLASS)).toBe(false);
    await vi.advanceTimersByTimeAsync(TO_LIVE - 1);
    expect(has(SPLASH_LIVE_CLASS)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(has(SPLASH_LIVE_CLASS)).toBe(true);
  });

  it('a slower artwork, still in time: the clock waits for it, so it is never cut short', async () => {
    fakeImages(600);
    runBoot();
    await vi.advanceTimersByTimeAsync(600 + TO_LIVE - 1);
    expect(has(SPLASH_LIVE_CLASS)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(has(SPLASH_LIVE_CLASS)).toBe(true);
    expect(has(SPLASH_DISMISS_CLASS)).toBe(false);
  });

  it('an artwork not downloaded in time (a clock from its request, not frames): no empty screen, the splash fades away', async () => {
    fakeImages(5000);
    runBoot();
    await vi.advanceTimersByTimeAsync(SPLASH_TIMING.artDeadline - 1);
    expect(has(SPLASH_DISMISS_CLASS)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(has(SPLASH_DISMISS_CLASS)).toBe(true);
    // It arriving afterwards does not bring the splash back.
    await vi.advanceTimersByTimeAsync(5000);
    expect(has(SPLASH_LIVE_CLASS)).toBe(false);
  });

  it('an artwork that fails to load: skipped at once', async () => {
    fakeImages('error');
    runBoot();
    await vi.advanceTimersByTimeAsync(10);
    expect(has(SPLASH_OFF_CLASS)).toBe(true);
    expect(has(SPLASH_LIVE_CLASS)).toBe(false);
  });

  it('a reload or a later page in the same session: skipped before it is drawn, nothing downloaded', () => {
    const images = fakeImages(0);
    sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    runBoot();
    expect(has(SPLASH_OFF_CLASS)).toBe(true);
    expect(images).toHaveLength(0);
  });

  it('no artwork address: skipped, nothing downloaded', () => {
    const images = fakeImages(0);
    runBoot(null);
    expect(has(SPLASH_OFF_CLASS)).toBe(true);
    expect(images).toHaveLength(0);
  });

  it('no session storage (private mode, blocked): skipped rather than shown every time', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });
    try {
      runBoot();
      expect(has(SPLASH_OFF_CLASS)).toBe(true);
    } finally {
      Object.defineProperty(window, 'sessionStorage', original!);
    }
  });

  it("the shopper's first touch or key fades it, before React has loaded", () => {
    fakeImages(100);
    runBoot();
    window.dispatchEvent(new Event('pointerdown'));
    expect(has(SPLASH_DISMISS_CLASS)).toBe(true);
  });

  it('leaves no listener behind: once the splash has ended, touches no longer reach it', async () => {
    fakeImages(0);
    runBoot();
    await vi.advanceTimersByTimeAsync(TO_LIVE + SPLASH_TIMING.gone);
    html.classList.remove(SPLASH_LIVE_CLASS); // what React does once it is gone
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new Event('keydown'));
    expect(has(SPLASH_DISMISS_CLASS)).toBe(false);
  });

  it('once React has removed the splash, nothing it does touches <html> any more', async () => {
    fakeImages(300);
    runBoot();
    el.remove();
    await vi.advanceTimersByTimeAsync(2000);
    window.dispatchEvent(new Event('pointerdown'));
    expect([...html.classList].filter((c) => c.startsWith('rk-splash'))).toEqual([]);
  });
});

describe('rukn-splash.scss', () => {
  const css = readFileSync('app/styles/06-brand/rukn-splash.scss', 'utf8');

  it('never takes a click and hides completely for a skipped visit', () => {
    expect(css).toMatch(/\.rk-splash\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.rk-splash-off \.rk-splash\s*\{\s*display:\s*none !important/);
  });

  it('shows the artwork whole (never cropped) and only fills the sides with its blurred copy', () => {
    expect(css).toMatch(/\.rk-splash__art\s*\{[^}]*object-fit:\s*contain/);
    expect(css).toMatch(/\.rk-splash__fill\s*\{[^}]*filter:\s*blur/);
  });

  it('the artwork fades in on its own (CSS), so a busy page never holds it back', () => {
    expect(css).toMatch(/\.rk-splash__art\s*\{[^}]*animation:\s*rk-splash-settle/);
  });

  it('gets out of the way on its own, matching SPLASH_TIMING, even with no script', () => {
    const s = (ms: number) => `${ms / 1000}s`;
    const live = css.slice(css.indexOf('.rk-splash-live .rk-splash {'));
    expect(live).toContain(
      `rk-splash-auto-out ${s(SPLASH_TIMING.gone - SPLASH_TIMING.autoOut)} ease ${s(SPLASH_TIMING.autoOut)} forwards`
    );
    expect(live).toContain(`rk-splash-auto-hide 0s linear ${s(SPLASH_TIMING.gone)} forwards`);
    // Should the artwork's paint never be reported: slower timings from parsing.
    expect(css).toContain(`rk-splash-late-hide 0s linear ${s(SPLASH_TIMING.fallbackGone)} forwards`);
    // The fade is opacity alone (compositor-run, on time even while the page loads).
    expect(css).toMatch(/@keyframes rk-splash-auto-out \{\s*to \{\s*opacity: 0;\s*\}\s*\}/);
  });

  it('stops every animation for reduced motion', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none !important');
    expect(reduced).toContain('transition: none !important');
    // …and ends sooner, still on the same clock.
    expect(reduced).toContain(`rk-splash-auto-out 0s linear ${SPLASH_TIMING.goneReduced / 1000}s forwards`);
  });
});

describe('twilight.json', () => {
  const settings = manifest.settings as Array<Record<string, unknown>>;
  it('declares the switch (on by default) and the artwork upload', () => {
    expect(settings.find((s) => s.id === 'rukn_splash')).toMatchObject({ type: 'boolean', value: true });
    expect(settings.find((s) => s.id === 'rukn_splash_image')).toMatchObject({
      type: 'string',
      format: 'image',
      value: null,
    });
  });
});
