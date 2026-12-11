import { lazy, Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import themeTranslations from 'virtual:twilight/theme-translations';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useUser } from '@salla.sa/twilight-theme-engine/hooks/useUser';
import { deliveryPickerEnabled } from '../../lib/delivery';
import { loginArtCss } from '../../lib/loginArt';
import { useDocumentClass } from '@salla.sa/twilight-theme-engine/hooks/useDocumentClass';
import { Footer } from './Footer';
import { Header } from './Header';
import { ImportantLinksSheet } from './ImportantLinksSheet';
import { MobileAccountSheet } from './MobileAccountSheet';
import { WhatsAppFloat } from '../common/WhatsAppFloat';
import { MobileBottomBar } from './MobileBottomBar';
import { MobilePageTitleBar } from './MobilePageTitleBar';
import { RuknSplash } from './RuknSplash';
import { useRuknChrome } from '../../hooks/useRuknChrome';
import { fillComponentTranslations, type ComponentLang } from '../../lib/componentTranslations';

/**
 * Theme layout — passed to `<TwilightProvider layout={ThemeLayout}>` in
 * `app/routes/__root.tsx` to swap in the rebuilt {@link Header} and the same
 * global modals (offer / login / scopes) as the engine's `MasterLayout`.
 *
 * `Footer` is a fork of the engine's (`./Footer`, see `FORKS.md`) for its contacts
 * column; `Header` is theme-owned since it's deeply specific to this theme's
 * nav/search/account UI.
 */
const SallaLoginModal = lazy(() =>
  import('@salla.sa/twilight-components-react/login-modal').then((m) => ({
    default: m.SallaLoginModal,
  }))
);
const SallaScopes = lazy(() =>
  import('@salla.sa/twilight-components-react/scopes').then((m) => ({
    default: m.SallaScopes,
  }))
);
const SallaOfferModal = lazy(() =>
  import('@salla.sa/twilight-components-react/offer-modal').then((m) => ({
    default: m.SallaOfferModal,
  }))
);
// Salla's delivery location picker (addresses, map, pickup branch); opened by
// the home delivery bar and by Salla's own triggers (first visit, cart click).
const SallaBulletDelivery = lazy(() =>
  import('@salla.sa/twilight-components-react/bullet-delivery').then((m) => ({
    default: m.SallaBulletDelivery,
  }))
);
const SallaLocalizationModal = lazy(() =>
  import('@salla.sa/twilight-components-react/localization-modal').then((m) => ({
    default: m.SallaLocalizationModal,
  }))
);

export interface ThemeLayoutProps {
  children: ReactNode;
}

const IMG_RATIOS = ['auto', 'square', 'landscape', 'portrait'] as const;
type ImgRatio = (typeof IMG_RATIOS)[number];

/**
 * Read the `product_card_img_ratio` dropdown setting (string, or `[{value}]`).
 * No value means `auto`, the old Twig card, so a store moving over keeps its look.
 */
function productImageRatio(raw: unknown): ImgRatio {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return (IMG_RATIOS as readonly string[]).includes(value ?? '') ? (value as ImgRatio) : 'auto';
}

/** Whether the merchant's `squar_photo_bg_image_size` dropdown asks for cover. */
function squarePhotosCover(raw: unknown): boolean {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return value === 'cover';
}

/**
 * The engine's shared modals ThemeLayout mounts globally, each gated on
 * whether the store actually needs it: the offer modal always, the
 * language / currency switcher only when the store has more than one of
 * either, the login modal only for a guest, scopes only when the store has
 * one. Split out from {@link ThemeLayout} itself so that component stays
 * about the page structure (header, footer, bottom bar, sheets) rather than
 * also carrying every modal's own gating condition.
 */
function GlobalModals() {
  const { store, currency, theme } = useTwilight();
  const rukn = useRuknChrome().header;
  // The merchant's artwork above Salla's login form (Rukn look only; `06-brand/rukn-account.scss`).
  const loginArt = rukn ? loginArtCss((theme?.settings as { login_art_image?: unknown } | undefined)?.login_art_image) : null;
  const { locale } = useTranslation();
  const { isLoggedIn } = useUser();
  // Esc closes Salla's login window (it handles Esc only while loading). Its own
  // close button does it, so Salla's close path and events run as on a tap.
  // A key pressed inside its iframe stays in Salla's page.
  useEffect(() => {
    if (isLoggedIn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      document
        .querySelector<HTMLElement>('salla-modal.s-login-modal[visible] .s-modal-close')
        ?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isLoggedIn]);
  const showLocalization =
    !!store?.settings?.is_multilingual || !!store?.settings?.currencies_enabled;

  return (
    <>
      <Suspense>
        <SallaOfferModal />
      </Suspense>

      {/* Language / currency switcher — the header nav's sticky footer buttons
          dispatch `localization::open`; mount the modal here since our Header
          replaces the engine one that normally hosts it. */}
      {showLocalization && (
        <Suspense>
          <SallaLocalizationModal
            language={locale}
            currency={currency?.code || 'SAR'}
            suppressHydrationWarning
          />
        </Suspense>
      )}

      {!isLoggedIn && loginArt && <style>{loginArt}</style>}
      {!isLoggedIn && (
        <Suspense>
          <SallaLoginModal
            isEmailAllowed={store?.settings?.auth?.email_allowed}
            isMobileAllowed={store?.settings?.auth?.mobile_allowed}
            suppressHydrationWarning
          />
        </Suspense>
      )}

      {deliveryPickerEnabled(store as Parameters<typeof deliveryPickerEnabled>[0]) && (
        <Suspense>
          <SallaBulletDelivery suppressHydrationWarning />
        </Suspense>
      )}

      {store?.scope && (
        <Suspense>
          <SallaScopes
            selection={store?.scope?.display_as === 'popup' ? 'mandatory' : 'optional'}
            suppressHydrationWarning
          />
        </Suspense>
      )}
    </>
  );
}

export function ThemeLayout({ children }: ThemeLayoutProps) {
  const { theme } = useTwilight();
  // Owned here so the header's nav drawer and the mobile bottom bar's Categories
  // tab drive the same slide-in panel.
  const [navOpen, setNavOpen] = useState(false);
  // The mobile bottom bar's My Account tab opens this sheet (the customer's
  // links, settings, contacts and the footer widgets, which the page footer
  // doesn't show on mobile).
  const [accountOpen, setAccountOpen] = useState(false);
  // Its own "Important links" row opens this one in turn -- a second
  // full-screen sheet for the footer menu, not a drill-in within the first.
  const [importantLinksOpen, setImportantLinksOpen] = useState(false);

  // Close every sheet/drawer on any route change — a bottom-bar tab (Home,
  // Cart) or a link inside one of them navigates without touching their own
  // state, so they would otherwise stay open over the new page.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    setNavOpen(false);
    setAccountOpen(false);
    setImportantLinksOpen(false);
  }, [pathname]);

  // Fill the web components' strings the store's pack lacks from the theme's
  // locale files, each time a pack loads (`subscribe` also runs at once when one already has).
  useEffect(() => {
    const lang = window.salla?.lang as
      | (ComponentLang & { subscribe?: (fn: () => void) => () => void })
      | undefined;
    if (typeof lang?.subscribe !== 'function' || typeof lang.add !== 'function') return;
    return lang.subscribe(() => fillComponentTranslations(lang, themeTranslations));
  }, []);

  // Bottom bar look and Offers tab (`twilight.json` settings).
  const barSettings = theme?.settings as
    | { mobile_bar_offers_tab?: unknown }
    | undefined;
  // `header_style: rukn`: royal purple becomes the page's primary colour
  // (`06-brand/rukn-chrome.scss`, `.theme-rukn`), so buttons and accents on
  // every page match the header. Classic stores keep their own colour.
  const rukn = useRuknChrome();
  const ruknTheme = rukn.header ? ' theme-rukn' : '';
  // Salla's own pop-ups (the "added to cart" toast, modals) open on <body>,
  // outside this layout: give <body> the same colour so none falls back to the
  // store's dashboard colour.
  useDocumentClass({ body: { class: ruknTheme ? 'theme-rukn' : undefined } });
  const imgRatio = productImageRatio(theme?.settings?.product_card_img_ratio);
  const squarePhotos = squarePhotosCover(theme?.settings?.squar_photo_bg_image_size)
    ? ' square-photos--cover'
    : '';

  return (
    <>
      {/* The opening screen (first page of a visit, artwork uploaded, Rukn look). First in
          the HTML so it is in the first paint; it covers the page, never replaces it. */}
      <RuknSplash />
      <div
        className={`app-inner flex flex-col min-h-full product-card-img--${imgRatio}${squarePhotos}${ruknTheme}`}
        suppressHydrationWarning
      >
        <Header navOpen={navOpen} onNavOpenChange={setNavOpen} />
        <MobilePageTitleBar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        {/* Not in a Suspense boundary, so the footer hydrates with the page. App snippets run
            once the SDK is ready, which can be before a boundary hydrates, and some insert next
            to `.store-footer` (a "recently viewed" section on agran): inside a boundary still
            waiting, React found their nodes, failed to hydrate (React #418) and dropped them. */}
        <Footer />
        <MobileBottomBar
          navOpen={navOpen}
          onOpenNav={() => setNavOpen(true)}
          onCloseNav={() => setNavOpen(false)}
          accountOpen={accountOpen}
          onAccountOpenChange={setAccountOpen}
          secondSheetOpen={importantLinksOpen}
          onCloseSecondSheet={() => setImportantLinksOpen(false)}
          variant={rukn.bar ? 'rukn' : 'classic'}
          offersTab={barSettings?.mobile_bar_offers_tab === true}
        />
        <WhatsAppFloat />
      </div>

      <MobileAccountSheet
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onOpenImportantLinks={() => {
          setAccountOpen(false);
          setImportantLinksOpen(true);
        }}
      />

      <ImportantLinksSheet open={importantLinksOpen} onClose={() => setImportantLinksOpen(false)} />

      <GlobalModals />
    </>
  );
}
