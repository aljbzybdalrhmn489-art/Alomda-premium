import { useEffect, useRef, useState } from 'react';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { isNativeApp } from '@salla.sa/twilight-theme-engine/native-app';
import { useHydrated } from '../../hooks/useHydrated';
import {
  requestedByApp,
  splashConfig,
  splashRemaining,
  SPLASH_BOOT_SCRIPT,
  SPLASH_DISMISS_CLASS,
  SPLASH_LIVE_CLASS,
  SPLASH_MARK,
  SPLASH_OFF_CLASS,
  SPLASH_TIMING,
} from '../../lib/splash';
import splashCss from '../../styles/06-brand/rukn-splash.scss?inline';

const SPLASH_CLASSES = [SPLASH_OFF_CLASS, SPLASH_DISMISS_CLASS, SPLASH_LIVE_CLASS];

/** When a `performance` mark was set (ms since navigation), or null. */
function markTime(name: string): number | null {
  return performance.getEntriesByName?.(name, 'mark')[0]?.startTime ?? null;
}

/** Without JavaScript nothing would remove it: never draw it then. */
const NO_SCRIPT_CSS = '<style>.rk-splash{display:none!important}</style>';

/**
 * The Rukn opening screen: the merchant's artwork over the store, on the first
 * page of a visit only (rules in `lib/splash.ts`, look in
 * `06-brand/rukn-splash.scss`).
 *
 * Drawn by the server with the page, so it is there from the first paint and
 * the store renders underneath it as usual (its content stays in the HTML for
 * search engines; the splash is `aria-hidden`). An inline script decides,
 * before that paint, whether this visit skips it, loads the artwork and starts
 * its clock when the artwork is painted; the CSS plays and ends it on that
 * clock. React only removes the element once that is over: the store's own
 * readiness never holds it, nor shortens it.
 *
 * It never returns: a page reached inside the app (client navigation), or the
 * page React rebuilds should hydrating fail, mounts it after hydration, which
 * renders nothing and clears what the splash left on `<html>`.
 */
export function RuknSplash() {
  const { theme, settings } = useTwilight();
  const config = splashConfig({
    settings: theme?.settings as Record<string, unknown> | undefined,
    inApp: requestedByApp(settings),
  });
  // False only while hydrating the server's HTML: the one time it may show.
  const hydrated = useHydrated();
  const [shown, setShown] = useState(() => !hydrated);
  const hydrating = useRef(shown);

  useEffect(() => {
    const html = document.documentElement;
    if (!hydrating.current) {
      html.classList.remove(...SPLASH_CLASSES);
      return;
    }
    if (!config.enabled) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const has = (name: string) => html.classList.contains(name);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let settled = false;
    let dismissed = false;

    // Over: stop watching, and remove it.
    const end = () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      setShown(false);
    };
    const endIn = (ms: number) => {
      settled = true;
      timers.push(setTimeout(end, ms));
    };

    const decide = () => {
      if (settled) return;
      if (has(SPLASH_OFF_CLASS) || isNativeApp()) return endIn(0);
      if (has(SPLASH_DISMISS_CLASS)) return endIn(SPLASH_TIMING.dismissFade);
      // The artwork is not painted yet: its clock has not started.
      if (!has(SPLASH_LIVE_CLASS)) return;
      endIn(splashRemaining(performance.now() - (markTime(SPLASH_MARK) ?? 0), reduced));
    };

    const observer = new MutationObserver(() => {
      // A touch, or an artwork too slow or broken, after the leave was timed: it fades now.
      if (!dismissed && (has(SPLASH_DISMISS_CLASS) || has(SPLASH_OFF_CLASS))) {
        dismissed = true;
        timers.forEach(clearTimeout);
        timers.length = 0;
        settled = false;
      }
      decide();
    });
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    decide();
    // The safety net, should no class ever change (the CSS has already hidden it by then).
    timers.push(setTimeout(end, SPLASH_TIMING.fallbackGone + 200));
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
    };
    // Once, on hydration: the splash never comes back during the visit.
  }, []);

  // Its classes are cleared only after the element is gone (sooner would restart its CSS).
  useEffect(() => {
    if (!shown && hydrating.current) document.documentElement.classList.remove(...SPLASH_CLASSES);
  }, [shown]);

  if (!config.enabled || !shown) return null;

  return (
    <>
      <style>{splashCss}</style>
      <noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT_CSS }} />
      <script data-art={config.image} dangerouslySetInnerHTML={{ __html: SPLASH_BOOT_SCRIPT }} />
      {/* Images, not CSS backgrounds: `decoding="sync"` paints the artwork in the same frame
          it is ready (Chrome otherwise defers a large picture to a later frame, which a busy page
          can hold back for a second). `loading="lazy"`: a visit that skips the splash
          (`display: none`) never downloads it. The boot script has already started the download. */}
      <div className="rk-splash" aria-hidden="true" data-testid="rukn-splash">
        <img className="rk-splash__fill" src={config.image} alt="" loading="lazy" decoding="sync" />
        <img className="rk-splash__art" src={config.image} alt="" loading="lazy" decoding="sync" />
        <div className="rk-splash__glow" />
      </div>
    </>
  );
}
