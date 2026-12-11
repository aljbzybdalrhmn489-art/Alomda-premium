/**
 * The Rukn opening (splash) screen: when it shows, and when it leaves. Pure
 * helpers, so the rules are tested apart from the component
 * (`components/layout/RuknSplash.tsx`).
 *
 * The screen is the merchant's own artwork (`rukn_splash_image`), shown whole.
 * With no artwork uploaded there is no splash at all, so a store that never
 * set one is untouched.
 */
import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';
import { ruknLook } from '../hooks/useRuknChrome';

export interface SplashConfig {
  /** Shown at all: switched on, artwork uploaded, Rukn look, not inside the Salla app. */
  enabled: boolean;
  /**
   * The artwork URL. On Salla's CDN, a copy sized for a phone screen in the
   * browser's best format (never enlarged or reshaped: `fit=scale-down`).
   */
  image?: string;
}

/** Width of the artwork copy requested from Salla's CDN: sharp on a phone at 3x, and on a computer. */
export const SPLASH_IMAGE_WIDTH = 1200;

/** `sessionStorage` key: the splash already played in this tab's session. */
export const SPLASH_SEEN_KEY = 'rk-splash-seen';
/** On `<html>`: this visit skips the splash (already seen in this session, or its artwork failed to load). */
export const SPLASH_OFF_CLASS = 'rk-splash-off';
/**
 * On `<html>` when the shopper touches, scrolls or types, or when the artwork
 * could not be downloaded in time: the splash fades at once.
 */
export const SPLASH_DISMISS_CLASS = 'rk-splash-dismiss';
/**
 * On `<html>` once the artwork itself is painted (downloaded, and a frame
 * drawn): its timings start from here, not from when the page or its
 * cover was parsed, so a page busy loading never uses up the showing unseen.
 */
export const SPLASH_LIVE_CLASS = 'rk-splash-live';
/** `performance` mark set with {@link SPLASH_LIVE_CLASS}: the clock for {@link splashRemaining}. */
export const SPLASH_MARK = 'rk-splash';

/**
 * The splash's timings, in ms. Its clock starts when the artwork itself is
 * painted ({@link SPLASH_LIVE_CLASS}), not when the page or its purple cover
 * is: on any device the artwork is then seen for the same time, and never
 * leaves before it has appeared. The store's own readiness does not change
 * them, so a fast and a slow device show the same splash. The CSS
 * (`06-brand/rukn-splash.scss`) uses the same numbers, so it ends on time even
 * if the script never runs.
 */
export const SPLASH_TIMING = {
  /**
   * From when the artwork is requested (as the page is parsed): it must be
   * downloaded by then, or the splash is skipped (a soft fade) rather than
   * hold an empty screen over the store. An artwork that fails is skipped at
   * once.
   */
  artDeadline: 1000,
  /** From the artwork's paint: shown whole until here… */
  autoOut: 1400,
  /** …then faded out, gone here. */
  gone: 1800,
  /** With reduced motion: a still screen, gone here, without a fade. */
  goneReduced: 1200,
  /** After a touch, click, scroll or key: the CSS fade (0.22s), then removed. */
  dismissFade: 300,
  /** Last resort, from parsing, should the artwork's paint never be reported. */
  fallbackGone: 3400,
} as const;

/**
 * An image URL safe to put in a CSS `url("…")`: http(s), protocol-relative, or
 * a same-site path (the local preview's uploads), with no quote, bracket,
 * backslash or space to break out of it.
 */
export function safeImageUrl(url: unknown): string | undefined {
  const value = typeof url === 'string' ? url.trim() : '';
  if (!/^((https?:)?\/\/|\/(?!\/))/i.test(value) || /[<>"'\\\s()]/.test(value)) return undefined;
  return value;
}

/** Whether the page was requested by the Salla mobile app (`s-app-os` header), which has its own splash. */
export function requestedByApp(storeContext: unknown): boolean {
  const ctx = storeContext as
    | { jitsu?: { context?: { extra?: { headers?: Record<string, unknown> } } } }
    | undefined;
  const os = ctx?.jitsu?.context?.extra?.headers?.['s-app-os'];
  return typeof os === 'string' && ['ios', 'android'].includes(os.toLowerCase());
}

/**
 * The splash for this store, from the theme settings (`twilight.json`):
 * - `rukn_splash_image`: the artwork. None uploaded, no splash;
 * - `rukn_splash` (switch): on unless the merchant turns it off (a store that
 *   never saved it sends nothing, which means on, the declared default);
 * - only with the Rukn look (the purple header): a classic store is untouched.
 */
export function splashConfig(input: { settings: Record<string, unknown> | undefined; inApp?: boolean }): SplashConfig {
  const s = input.settings ?? {};
  const uploaded = safeImageUrl(s.rukn_splash_image);
  const image = uploaded && safeImageUrl(getCdnImageUrl(uploaded, { width: SPLASH_IMAGE_WIDTH }));
  const enabled = !!image && s.rukn_splash !== false && ruknLook(s).header && !input.inApp;
  return { enabled, image: enabled ? image : undefined };
}

/**
 * Milliseconds left until the splash is gone, `elapsed` ms after the artwork
 * was painted (0: remove it now). The CSS fades it on the same schedule;
 * this removes the element once that is over.
 */
export function splashRemaining(elapsed: number, reducedMotion: boolean): number {
  const end = reducedMotion ? SPLASH_TIMING.goneReduced : SPLASH_TIMING.gone;
  return Math.max(0, end - elapsed);
}

/**
 * Runs inline, before the splash's first paint (server HTML, ahead of React),
 * from a `<script data-art="…">` carrying the artwork URL:
 * - a visit that already saw it (or with no session storage) gets
 *   {@link SPLASH_OFF_CLASS}: it is never drawn, and its artwork never
 *   downloaded (lazy images under `display: none`);
 * - otherwise the visit is marked seen, so a reload or another page in this
 *   session skips it;
 * - the artwork download starts at once, at high priority. Once it is
 *   downloaded, the next painted frame shows it (the page's `<img>` decodes
 *   it in that frame, `decoding="sync"`; `decode()` on this copy would wait
 *   on a busy page): {@link SPLASH_LIVE_CLASS} and the mark start its timings;
 * - an artwork that fails is skipped at once ({@link SPLASH_OFF_CLASS}); one
 *   not downloaded {@link SPLASH_TIMING.artDeadline} after it was requested
 *   fades away ({@link SPLASH_DISMISS_CLASS}): a clock, not frames, so a busy
 *   device never stretches that wait;
 * - the first touch, click, scroll or key fades it at once, before React has
 *   even loaded. Those listeners are removed once it has ended;
 * - once the splash has left the page (React removed it), nothing it does
 *   touches `<html>` any more.
 */
export const SPLASH_BOOT_SCRIPT = `(function(){var h=document.documentElement,c=h.classList,s=document.currentScript,u=s&&s.getAttribute('data-art'),T=['pointerdown','keydown','wheel','touchstart'],O={passive:true,capture:true},ok=0,i;
try{if(!u||sessionStorage.getItem('${SPLASH_SEEN_KEY}')){c.add('${SPLASH_OFF_CLASS}');return}sessionStorage.setItem('${SPLASH_SEEN_KEY}','1')}catch(e){c.add('${SPLASH_OFF_CLASS}');return}
var alive=function(){return document.readyState==='loading'||!!document.querySelector('.rk-splash')},
stop=function(){T.forEach(function(t){window.removeEventListener(t,off,O)})},
end=function(k){stop();if(alive())c.add(k)},
off=function(){end('${SPLASH_DISMISS_CLASS}')},
frame=function(f){if(window.requestAnimationFrame)requestAnimationFrame(function(){requestAnimationFrame(f)});else f()},
live=function(){if(c.contains('${SPLASH_DISMISS_CLASS}')||c.contains('${SPLASH_OFF_CLASS}')||!alive())return stop();try{performance.mark('${SPLASH_MARK}')}catch(e){}c.add('${SPLASH_LIVE_CLASS}');setTimeout(stop,${SPLASH_TIMING.gone})},
ready=function(){if(ok)return;ok=1;frame(live)};
T.forEach(function(t){window.addEventListener(t,off,O)});
i=new Image();try{i.fetchPriority='high'}catch(e){}
i.onerror=function(){ok=1;end('${SPLASH_OFF_CLASS}')};
i.onload=ready;
i.src=u;
setTimeout(function(){if(!ok){ok=1;off()}},${SPLASH_TIMING.artDeadline})})();`;
