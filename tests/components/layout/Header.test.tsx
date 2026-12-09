import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Header } from '../../../app/components/layout/Header';
import { HOME_ROUTE_ID } from '../../../app/lib/routeIds';

const state = {
  store: {
    url: '/',
    name: 'Acme',
    logo: 'logo.png',
    description: '<p>Handmade goods</p>',
    social: { twitter: 'https://x.com/acme' },
  } as Record<string, unknown>,
  theme: { settings: {} } as Record<string, unknown>,
  isHome: true,
  routeIds: [] as string[],
};

type RouterStateStub = {
  matches: { routeId: string }[];
};

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: RouterStateStub) => unknown }) =>
    select({
      matches: state.routeIds.map((routeId) => ({ routeId })),
    }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store, theme: state.theme }),
  useIsHome: () => state.isHome,
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ name }: { name: string }) => <div data-hook-slot={name} />,
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: (props: Record<string, unknown>) => (
    <img alt={String(props.alt ?? '')} src={String(props.src ?? '')} />
  ),
  Link: ({ to, children, className }: { to: string; children?: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('../../../app/components/layout/HeaderMainMenu', () => ({
  HeaderMainMenu: () => <div data-testid="header-main-menu" />,
}));
vi.mock('../../../app/components/layout/HeaderNav', () => ({
  HeaderNav: ({ open }: { open: boolean }) => <nav data-testid="header-nav" data-open={open} />,
}));
vi.mock('../../../app/components/layout/RuknNavDrawer', () => ({
  RuknNavDrawer: ({ open }: { open: boolean }) => (
    <div data-testid="rukn-nav-drawer" data-open={open} />
  ),
}));

const nav = { hasContent: true };
vi.mock('../../../app/hooks/useNavHasContent', () => ({
  useNavHasContent: () => nav.hasContent,
}));

vi.mock('../../../app/components/layout/PageAdvertisements', () => ({
  PageAdvertisements: () => <div data-testid="advertisement-bar-render" />,
}));
vi.mock('@salla.sa/twilight-components-react/search', () => ({
  SallaSearch: () => <salla-search />,
}));
vi.mock('@salla.sa/twilight-components-react/social', () => ({
  SallaSocial: () => <salla-social />,
}));
vi.mock('@salla.sa/twilight-components-react/user-menu', () => ({
  SallaUserMenu: () => <salla-user-menu />,
}));
vi.mock('@salla.sa/twilight-components-react/cart-summary', () => ({
  SallaCartSummary: ({ children }: { children?: React.ReactNode }) => (
    <salla-cart-summary>{children}</salla-cart-summary>
  ),
}));

beforeEach(() => {
  state.store = {
    url: '/',
    name: 'Acme',
    logo: 'logo.png',
    description: '<p>Handmade goods</p>',
    social: { twitter: 'https://x.com/acme' },
  };
  state.theme = { settings: { header_style: 'classic', header_show_store_info: true } };
  state.isHome = true;
  state.routeIds = [];
  nav.hasContent = true;
});

afterEach(() => {
  document.documentElement.style.removeProperty('--app-safe-area-top');
  vi.unstubAllGlobals();
});

describe('Header', () => {
  it('renders the shell: logo, actions, search modal, cart, and the hook slots', () => {
    const { container, getAllByLabelText } = render(<Header />);
    expect(container.querySelector('header.site-header')).toBeTruthy();
    expect(container.querySelector('.site-header__brand img')).toBeTruthy();
    expect(container.querySelector('salla-user-menu')).toBeTruthy();
    expect(container.querySelector('salla-cart-summary')).toBeTruthy();
    expect(container.querySelector('salla-search')).toBeTruthy();
    // One search trigger, in the actions group opposite the menu button.
    expect(getAllByLabelText('Search')).toHaveLength(1);
    expect(container.querySelector('[data-hook-slot="header:start"]')).toBeTruthy();
    expect(container.querySelector('[data-hook-slot="header:end"]')).toBeTruthy();
  });

  it('names the logo link by the store name once', () => {
    const { container } = render(<Header />);
    const brand = container.querySelector('.site-header__brand')!;
    // The sr-only name is the link's name; the logo adds nothing (no "Acme logo").
    expect(brand.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(brand.querySelector('.sr-only')?.textContent).toBe('Acme');
  });

  it('shows the typographic wordmark instead of the logo when the theme setting asks', () => {
    state.theme = {
      settings: {
        header_wordmark: true,
        header_wordmark_text: 'ركن روائع الخليج',
        header_wordmark_latin: 'RUKN RAWAI AL KHALEEJ',
      },
    };
    const { container } = render(<Header />);
    const brand = container.querySelector('.site-header__brand')!;
    expect(brand.querySelector('img')).toBeNull();
    expect(brand.querySelector('.rk-wordmark__name')?.textContent).toBe('ركن روائع الخليج');
    expect(brand.querySelector('.rk-wordmark__latin')?.textContent).toBe('RUKN RAWAI AL KHALEEJ');
    // The accessible name stays the store's.
    expect(brand.querySelector('.sr-only')?.textContent).toBe('Acme');
  });

  it('falls back to the store name as the wordmark when there is no logo', () => {
    state.store = { ...state.store, logo: undefined };
    state.theme = { settings: { header_style: 'classic' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.rk-wordmark__name')?.textContent).toBe('Acme');
    expect(container.querySelector('.rk-wordmark__latin')).toBeNull();
  });

  it('rukn style: navy variant with menu + search at the start, wishlist + cart at the end', () => {
    state.theme = {
      settings: {
        header_style: 'rukn',
        header_wordmark: true,
        header_wordmark_text: 'ركن روائع الخليج',
        header_wordmark_tagline: 'للعناية والتجميل',
        header_wordmark_show_logo: true,
      },
    };
    const { container } = render(<Header />);
    expect(container.querySelector('header.site-header--rukn')).not.toBeNull();
    const start = container.querySelector('.site-header__nav-toggle')!;
    const end = container.querySelector('.site-header__actions')!;
    expect(start.querySelector('.site-header__search')).not.toBeNull();
    expect(end.querySelector('.site-header__search')).toBeNull();
    expect(end.querySelector('.site-header__wishlist')?.getAttribute('href')).toBe('/wishlist');
    // The menu button (the Rukn drawer on phones) replaces the old phone account icon.
    expect(start.querySelector('button[aria-haspopup="dialog"][aria-expanded]')).not.toBeNull();
    expect(start.querySelector('.site-header__account-mobile')).toBeNull();
    // The store's own logo as the emblem, plus the tagline from the settings.
    expect(container.querySelector('.rk-wordmark__emblem')?.getAttribute('src')).toBe(
      state.store.logo
    );
    expect(container.querySelector('.rk-wordmark__tagline')?.textContent).toBe('للعناية والتجميل');
  });

  it('rukn style on phones: the menu button opens the Rukn drawer, not the store menu', () => {
    state.theme = { settings: { header_style: 'rukn' } };
    const mql = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(max-width: 767px)',
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
    const { getByLabelText, getByTestId } = render(<Header />);
    fireEvent.click(getByLabelText('Menu'));
    expect(getByTestId('rukn-nav-drawer').getAttribute('data-open')).toBe('true');
    expect(getByTestId('header-nav').getAttribute('data-open')).toBe('false');
    mql.mockRestore();
  });

  it('rukn style on wider screens: the menu button keeps the store menu drawer', () => {
    state.theme = { settings: { header_style: 'rukn' } };
    const mql = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
    const { getByLabelText, getByTestId } = render(<Header />);
    fireEvent.click(getByLabelText('Menu'));
    expect(getByTestId('header-nav').getAttribute('data-open')).toBe('true');
    expect(getByTestId('rukn-nav-drawer').getAttribute('data-open')).toBe('false');
    mql.mockRestore();
  });

  describe('delivery location entry (Salla picker)', () => {
    const picker = { features: ['bullet-delivery-v2'], settings: { bullet_delivery: { enabled: true } } };

    it('rukn home: shows the entry in the header and reserves its height from the server render', () => {
      state.theme = { settings: { header_style: 'rukn' } };
      state.store = { ...state.store, ...picker };
      state.routeIds = [HOME_ROUTE_ID];
      const html = renderToString(<Header />);
      expect(html).toContain('site-header--delivery');
      expect(html).toContain('site-header__delivery');
      expect(html).toContain('Choose delivery location');
    });

    it('stays off the header on other pages, without the picker, and without the rukn look', () => {
      state.theme = { settings: { header_style: 'rukn' } };
      state.store = { ...state.store, ...picker };
      state.routeIds = ['/{-$locale}/cart'];
      expect(render(<Header />).container.querySelector('.site-header__delivery')).toBeNull();

      state.routeIds = [HOME_ROUTE_ID];
      state.store = { ...state.store, settings: { bullet_delivery: { enabled: false } } };
      expect(render(<Header />).container.querySelector('.site-header__delivery')).toBeNull();

      state.store = { ...state.store, ...picker };
      state.theme = { settings: { header_style: 'classic' } };
      expect(render(<Header />).container.querySelector('.site-header__delivery')).toBeNull();
    });

    it("leaves the entry to Salla's own header button when that is on (one entry point)", () => {
      state.theme = { settings: { header_style: 'rukn' } };
      state.store = {
        ...state.store,
        features: ['bullet-delivery-v2'],
        settings: { bullet_delivery: { enabled: true, header_access_point: true } },
      };
      state.routeIds = [HOME_ROUTE_ID];
      const { container } = render(<Header />);
      expect(container.querySelector('.site-header__delivery')).toBeNull();
      expect(container.querySelector('.site-header--delivery')).toBeNull();
    });

    it("opens Salla's picker through its documented event", () => {
      state.theme = { settings: { header_style: 'rukn' } };
      state.store = { ...state.store, ...picker, shipping: { delivery_location: { city: 'الرياض', district: 'النرجس' } } };
      state.routeIds = [HOME_ROUTE_ID];
      const emit = vi.fn();
      const prev = (window as unknown as { salla?: unknown }).salla;
      (window as unknown as { salla: unknown }).salla = { event: { emit, dispatch: vi.fn() } };
      const { container } = render(<Header />);
      const btn = container.querySelector('.site-header__delivery button') as HTMLButtonElement;
      expect(btn.textContent).toContain('النرجس، الرياض');
      fireEvent.click(btn);
      expect(emit).toHaveBeenCalledWith('salla::bullet-delivery.modal.open.requested');
      (window as unknown as { salla: unknown }).salla = prev;
    });
  });

  it('uses the Rukn header when header_style was never saved (the theme default)', () => {
    state.theme = { settings: {} };
    expect(render(<Header />).container.querySelector('.site-header--rukn')).toBeTruthy();
  });

  it('keeps the classic header when the merchant picks it', () => {
    state.theme = { settings: { header_style: 'classic' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header--rukn')).toBeNull();
    expect(container.querySelector('.site-header__wishlist')).toBeNull();
    expect(container.querySelector('.site-header__actions .site-header__search')).not.toBeNull();
  });

  it('drops the menu button when the menu would open empty', () => {
    nav.hasContent = false;
    const { container, queryByLabelText } = render(<Header />);
    expect(queryByLabelText('Menu')).toBeNull();
    // The cell stays, so the logo keeps its place.
    expect(container.querySelector('.site-header__nav-toggle')).toBeTruthy();
  });

  it('renders the store name, description and social links in the intro row', () => {
    state.routeIds = [HOME_ROUTE_ID];
    const { container } = render(<Header />);
    const intro = container.querySelector('.site-header__intro-inner');
    expect(intro?.querySelector('.site-header__intro-title')?.textContent).toBe('Acme');
    expect(container.querySelector('.site-header__intro-text')?.innerHTML).toContain(
      'Handmade goods'
    );
    expect(container.querySelector('.site-header__intro salla-social')).toBeTruthy();
  });

  it('hides the store info row when header_show_store_info is off', () => {
    state.routeIds = [HOME_ROUTE_ID];
    state.theme = { settings: { header_show_store_info: false } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeNull();
    expect(container.querySelector('header.site-header')).toBeTruthy();
  });

  it('hides the store info row when header_show_store_info is unset', () => {
    state.routeIds = [HOME_ROUTE_ID];
    state.theme = { settings: { header_style: 'classic' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeNull();
  });

  it('leaves the store contacts to the footer, out of the intro row', () => {
    state.routeIds = [HOME_ROUTE_ID];
    state.store = { ...state.store, contacts: { phone: '+971500000000', email: 'hi@acme.test' } };
    const { container } = render(<Header />);
    const intro = container.querySelector('.site-header__intro');
    expect(intro).toBeTruthy();
    expect(intro?.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull();
  });

  it("server-renders the store's phone and email in the default layout's top bar", () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    state.theme = { settings: { header_layout: 'default' } };
    state.store = { ...state.store, contacts: { phone: '8001111210', email: 'hi@acme.test' } };
    const { container } = render(<Header />);
    const contacts = container.querySelector('[data-testid="store-header-contacts"]')!;
    // Plain links, not a web component that fills in after the SDK loads.
    expect(contacts.tagName).toBe('DIV');
    expect(contacts.querySelector('a[href="tel:8001111210"]')?.textContent).toBe('8001111210');
    expect(contacts.querySelector('a[href="mailto:hi@acme.test"]')?.textContent).toBe('hi@acme.test');
  });

  it('leaves the contacts out of the top bar when the store has neither phone nor email', () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    state.theme = { settings: { header_layout: 'default' } };
    state.store = { ...state.store, contacts: { whatsapp: '966500000000' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__topnav')).toBeTruthy();
    expect(container.querySelector('[data-testid="store-header-contacts"]')).toBeNull();
  });

  it('omits the description block when the store has none', () => {
    state.routeIds = [HOME_ROUTE_ID];
    state.store.description = '';
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__intro-text')).toBeNull();
  });

  it('uses <h1> for the intro title on the homepage', () => {
    state.routeIds = [HOME_ROUTE_ID];
    const { container } = render(<Header />);
    expect(container.querySelector('h1.site-header__intro-title')?.textContent).toBe('Acme');
  });

  it('server-renders one <h1> on the homepage: the intro title when the row shows', () => {
    state.routeIds = [HOME_ROUTE_ID];
    const html = renderToString(<Header />);

    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h1 class="site-header__intro-title">Acme<\/h1>/);
  });

  it('server-renders one <h1> on the homepage: the store name in the logo link when the intro row is off', () => {
    state.theme = { settings: { header_style: 'classic' } };
    state.routeIds = [HOME_ROUTE_ID];
    const html = renderToString(<Header />);

    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(/site-header__brand[^]*<h1 class="sr-only">Acme<\/h1>/);
  });

  it('leaves the <h1> to the page everywhere but the homepage', () => {
    state.theme = { settings: { header_show_store_info: true, header_store_info_home_only: false } };
    state.routeIds = ['/{-$locale}/cart'];
    state.isHome = false;
    const html = renderToString(<Header />);

    expect(html).not.toMatch(/<h1\b/);
    expect(html).toContain('<span class="sr-only">Acme</span>');
  });

  it('shows the store info row on the homepage only by default', () => {
    state.routeIds = [HOME_ROUTE_ID];
    const { container, rerender } = render(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeTruthy();

    state.routeIds = ['/{-$locale}/$slug/p{$id}'];
    state.isHome = false;
    rerender(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeNull();
  });

  it('shows the store info row on every page when home-only is off', () => {
    state.theme = { settings: { header_show_store_info: true, header_store_info_home_only: false } };
    state.routeIds = ['/{-$locale}/$slug/p{$id}'];
    state.isHome = false;
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeTruthy();
  });

  it('never shows the store info row in the default header layout', () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    state.theme = { settings: { header_layout: 'default', header_store_info_home_only: false } };
    state.routeIds = [HOME_ROUTE_ID];
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__intro')).toBeNull();
  });

  it('opens the nav drawer when the menu button is clicked', () => {
    const { getByLabelText, getByTestId } = render(<Header />);
    const button = getByLabelText('Menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(getByTestId('header-nav').getAttribute('data-open')).toBe('true');
  });

  it('dispatches the search event when the search button is clicked', () => {
    const dispatch = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { dispatch } };
    const { getByLabelText } = render(<Header />);
    fireEvent.click(getByLabelText('Search'));
    expect(dispatch).toHaveBeenCalledWith('search::open');
  });

  it('pins the bar on scroll by default (header_is_sticky unset)', () => {
    const { container } = render(<Header />);
    Object.defineProperty(window, 'scrollY', { value: 10, configurable: true });
    fireEvent.scroll(window);
    expect(container.querySelector('.site-header__bar.is-scrolled')).toBeTruthy();
  });

  it("pins the default layout at the Salla app's status bar line, and follows the inset", async () => {
    const margins: string[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(_cb: unknown, options: { rootMargin?: string }) {
          margins.push(options.rootMargin ?? '');
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    // Only the header's pin observer sets a top margin; other observers on the page don't.
    const pinMargins = () => margins.filter((m) => m.startsWith('-'));
    state.theme = { settings: { header_layout: 'default' } };
    document.documentElement.style.setProperty('--app-safe-area-top', '62px');
    render(<Header />);
    expect(pinMargins().at(-1)).toBe('-62px 0px 0px 0px');

    // The app reports a new inset: the engine rewrites the variable.
    await act(async () => {
      document.documentElement.style.setProperty('--app-safe-area-top', '47px');
    });
    expect(pinMargins().at(-1)).toBe('-47px 0px 0px 0px');
  });

  it("opens with the status-bar strip, before anything else in the header, hidden from screen readers", () => {
    const { container } = render(<Header />);
    const strip = container.querySelector('header')!.firstElementChild!;
    expect(strip.className).toBe('site-header__safe-area');
    expect(strip.getAttribute('aria-hidden')).toBe('true');
  });

  it('never pins the bar when header_is_sticky is disabled', () => {
    state.theme = { settings: { header_is_sticky: false } };
    const { container } = render(<Header />);
    Object.defineProperty(window, 'scrollY', { value: 10, configurable: true });
    fireEvent.scroll(window);
    expect(container.querySelector('.site-header__bar.is-scrolled')).toBeNull();
  });

  it('adds the product-page modifier from route match state, not the body class', () => {
    state.routeIds = ['/{-$locale}/$slug/p{$id}'];
    const { container } = render(<Header />);
    expect(container.querySelector('header.site-header--product')).toBeTruthy();
  });

  it('omits the product-page modifier on other routes', () => {
    state.routeIds = ['/{-$locale}/cart'];
    const { container } = render(<Header />);
    expect(container.querySelector('header.site-header--product')).toBeNull();
  });

  it('adds the home modifier from route match state, so it is in the SSR markup', () => {
    state.routeIds = ['/{-$locale}/'];
    const { container } = render(<Header />);
    expect(container.querySelector('header.site-header--home')).toBeTruthy();
  });

  it('omits the home modifier on other routes', () => {
    state.routeIds = ['/{-$locale}/cart'];
    const { container } = render(<Header />);
    expect(container.querySelector('header.site-header--home')).toBeNull();
  });

  it('reserves the social row when the store has social links', () => {
    state.routeIds = [HOME_ROUTE_ID];
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__social-slot.has-links')).toBeTruthy();
  });

  it('does not reserve the social row when the store has no social links', () => {
    state.routeIds = [HOME_ROUTE_ID];
    state.store = { ...state.store, social: { twitter: '' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__social-slot')).toBeTruthy();
    expect(container.querySelector('.site-header__social-slot.has-links')).toBeNull();
  });

  it('does not reserve the social row for WhatsApp alone, which <salla-social> skips', () => {
    state.store = { ...state.store, social: { whatsapp: '966500000000' } };
    const { container } = render(<Header />);
    expect(container.querySelector('.site-header__social-slot.has-links')).toBeNull();
  });

  it("renders the engine's ad bar in the header's ad slot", () => {
    const { getByTestId } = render(<Header />);

    expect(getByTestId('advertisement-bar-render').closest('.site-header__ad')).not.toBeNull();
  });
});
