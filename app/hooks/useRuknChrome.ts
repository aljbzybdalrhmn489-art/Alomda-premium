import { useRouterState } from '@tanstack/react-router';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { CART_ROUTE_ID, CATEGORIES_ROUTE_ID, CATEGORY_ROUTE_ID, HOME_ROUTE_ID } from '../lib/routeIds';

type RuknSettings = {
  header_layout?: unknown;
  header_style?: unknown;
  footer_style?: unknown;
  mobile_bar_style?: unknown;
};

const unset = (value: unknown) => value === undefined || value === null || value === '';

/**
 * The Rukn look from the merchant's theme settings. Rukn is the theme's default
 * (`selected` in `twilight.json`), and a store that never saved a setting sends
 * no value at all, so a missing value means the default:
 * - `header`: the royal purple header, on the lite header layout only
 *   (`header_style`, unset = Rukn); it also makes purple and Cairo the page's
 *   look (`.theme-rukn`);
 * - `footer` / `bar`: the Rukn footer (`footer_style`) and bottom bar
 *   (`mobile_bar_style`). Unset, they follow the header, so a store keeps one
 *   consistent look (a classic header never gets a purple footer by default).
 * An explicit choice of `classic` or `rukn` is always kept.
 */
export function ruknLook(settings: RuknSettings | undefined): { header: boolean; footer: boolean; bar: boolean } {
  const s = settings ?? {};
  const header = s.header_layout !== 'default' && (unset(s.header_style) || s.header_style === 'rukn');
  const follow = (value: unknown) => (unset(value) ? header : value === 'rukn');
  return { header, footer: follow(s.footer_style), bar: follow(s.mobile_bar_style) };
}

/** {@link ruknLook} for the current store. */
export function useRuknChrome(): { header: boolean; footer: boolean; bar: boolean } {
  const { theme } = useTwilight();
  return ruknLook(theme?.settings as RuknSettings | undefined);
}

/**
 * Whether the current route is one of the pages that carry their own Rukn
 * title band (the categories index and a category's product list). They keep
 * the full brand header on phones in place of the mobile title bar. Route
 * match state, so the server and the client agree on the first paint.
 */
export function useIsRuknBandRoute(): boolean {
  return useRouterState({
    select: (state) =>
      state.matches.some(
        (m) => m.routeId === CATEGORY_ROUTE_ID || m.routeId === CATEGORIES_ROUTE_ID
      ),
  });
}

/**
 * Whether the current route is the cart, which opens with its own Rukn header
 * (title, item count, cart icon) in place of the mobile title bar.
 */
export function useIsCartRoute(): boolean {
  return useRouterState({
    select: (state) => state.matches.some((m) => m.routeId === CART_ROUTE_ID),
  });
}

/**
 * Whether the current route is the home page, from the router's matched route
 * (not the URL text), so the server and the client agree on the first paint.
 * The full Rukn footer is drawn there only (`Footer`).
 */
export function useIsHomeRoute(): boolean {
  return useRouterState({
    select: (state) => state.matches.some((m) => m.routeId === HOME_ROUTE_ID),
  });
}
