import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Footer } from '../../../app/components/layout/Footer';
import {
  footerLinks,
  linkIconKey,
  telHref,
  whatsappHref,
} from '../../../app/components/layout/RuknFooter';

const state = {
  store: {} as Record<string, unknown>,
  theme: { settings: {} as Record<string, unknown> },
  footerMenu: [] as unknown[],
  menuCalls: 0,
  home: true,
};

// The page the footer is on, as the router's matched route says (`useIsHomeRoute`).
vi.mock('../../../app/hooks/useRuknChrome', async (importOriginal) => ({
  ruknLook: (await importOriginal<typeof import('../../../app/hooks/useRuknChrome')>()).ruknLook,
  useIsHomeRoute: () => state.home,
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store, theme: state.theme }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_k: string, fb?: string) => fb ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ fallback }: { fallback?: unknown }) => <>{fallback as never}</>,
  useIsClient: () => true,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
  Image: () => <img alt="" />,
}));
vi.mock('@salla.sa/twilight-theme-engine/modal', () => ({ ImageModal: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/layout', () => ({ MadeWithSalla: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/api/menu', () => ({
  menu: {
    footer: async () => {
      state.menuCalls++;
      return state.footerMenu;
    },
  },
}));
vi.mock('@salla.sa/twilight-components-react/apps-icons', () => ({ SallaAppsIcons: () => null }));
vi.mock('@salla.sa/twilight-components-react/contacts', () => ({ SallaContacts: () => null }));
vi.mock('@salla.sa/twilight-components-react/social', () => ({ SallaSocial: () => <div data-testid="social" /> }));
vi.mock('@salla.sa/twilight-components-react/menu', () => ({ SallaMenu: () => null }));
vi.mock('@salla.sa/twilight-components-react/trust-badges', () => ({ SallaTrustBadges: () => null }));
vi.mock('@salla.sa/twilight-components-react/payments', () => ({
  SallaPayments: () => <ul data-testid="payments" />,
}));

function renderFooter(inSheet = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Footer inSheet={inSheet} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  state.store = { name: 'ركن', contacts: { phone: '920000000' }, settings: {} };
  state.theme = { settings: { footer_style: 'rukn' } };
  state.footerMenu = [
    { id: 1, title: 'سياسة الخصوصية', url: 'https://s.sa/ar/privacy/page-1' },
    { id: 2, title: 'الأسئلة الشائعة', url: 'https://s.sa/ar/faq/page-2' },
  ];
  state.menuCalls = 0;
  state.home = true;
});

describe('Rukn footer helpers', () => {
  it("picks a link's icon from the merchant's choice, else from its title", () => {
    expect(linkIconKey('terms', 'anything')).toBe('terms');
    expect(linkIconKey([{ value: 'auto' }], 'سياسة الخصوصية')).toBe('privacy');
    expect(linkIconKey(undefined, 'سياسة الاستبدال والاسترجاع')).toBe('returns');
    expect(linkIconKey(undefined, 'سياسة الشحن والتوصيل')).toBe('shipping');
    expect(linkIconKey(undefined, 'الشروط والأحكام')).toBe('terms');
    expect(linkIconKey(undefined, 'الأسئلة الشائعة')).toBe('faq');
    expect(linkIconKey(undefined, 'Shipping policy')).toBe('shipping');
    expect(linkIconKey('nope', 'صفحة')).toBe('page');
  });

  it("uses the merchant's own links when any is usable, else the store's footer menu", () => {
    const menu = [{ title: 'عن المتجر', url: '/about' }, { title: '', url: '/x' }];
    expect(footerLinks([], menu).map((l) => l.title)).toEqual(['عن المتجر']);
    const own = footerLinks(
      [
        { 'footer_links.title': 'الخصوصية', 'footer_links.url': '/privacy' },
        { url: { type: 'pages', url: '/terms', label: 'الشروط والأحكام' } },
        { 'footer_links.title': 'بلا رابط' },
        { title: 'خطير', url: 'javascript:alert(1)' },
      ],
      menu
    );
    expect(own).toEqual([
      { title: 'الخصوصية', url: '/privacy', icon: 'privacy' },
      { title: 'الشروط والأحكام', url: '/terms', icon: 'terms' },
    ]);
    // rows that give nothing usable fall back to the menu
    expect(footerLinks([{ title: 'x' }], menu).map((l) => l.url)).toEqual(['/about']);
  });

  it('builds WhatsApp and phone links only from real values', () => {
    expect(whatsappHref('966 50 123 4567')).toBe('https://wa.me/966501234567');
    expect(whatsappHref('+966501234567')).toBe('https://wa.me/966501234567');
    expect(whatsappHref('00966501234567')).toBe('https://wa.me/966501234567');
    expect(whatsappHref('https://wa.me/966501234567')).toBe('https://wa.me/966501234567');
    expect(whatsappHref('123')).toBeUndefined();
    expect(whatsappHref('')).toBeUndefined();
    expect(whatsappHref(undefined)).toBeUndefined();
    expect(telHref('+966 53 866 0577')).toBe('tel:+966538660577');
    expect(telHref('92')).toBeUndefined();
  });
});

describe('Rukn footer', () => {
  it("takes the classic footer's place: one <footer>, the store's own menu links", async () => {
    const { container } = renderFooter();
    expect(container.querySelectorAll('footer')).toHaveLength(1);
    expect(container.querySelector('.rk2-footer')).not.toBeNull();
    expect(container.querySelector('.store-footer')).toBeNull();
    await waitFor(() => expect(container.querySelectorAll('.rk2-footer__link')).toHaveLength(2));
    const first = container.querySelector('.rk2-footer__link');
    expect(first?.getAttribute('href')).toBe('https://s.sa/ar/privacy/page-1');
    expect(first?.textContent).toContain('سياسة الخصوصية');
    expect(screen.getByTestId('payments')).toBeTruthy();
  });

  it('outside the home page: the compact footer only, with the important links and the copyright', async () => {
    state.home = false;
    state.store.settings = { commercial_number: '1010639641' };
    const { container } = renderFooter();
    expect(container.querySelectorAll('footer')).toHaveLength(1);
    expect(screen.getByTestId('rukn-footer-compact')).toBeTruthy();
    // none of the full footer's marketing parts
    expect(container.querySelector('.rk2-footer__head')).toBeNull();
    expect(container.querySelector('.rk2-footer__contact-head')).toBeNull();
    expect(container.querySelector('.rk2-footer__official')).toBeNull();
    expect(container.querySelector('.rk2-footer__features')).toBeNull();
    expect(screen.queryByTestId('payments')).toBeNull();
    expect(container.querySelector('.rk2-footer__skyline')).toBeNull();
    // the policies stay one tap away, from the same source as the full footer
    await waitFor(() => expect(container.querySelectorAll('.rk2-footer__compact-link')).toHaveLength(2));
    expect(container.querySelector('.rk2-footer__compact-link')?.getAttribute('href')).toBe('https://s.sa/ar/privacy/page-1');
    expect(container.querySelector('.rk2-footer__copyright')?.textContent).toContain('ركن');
  });

  it("the compact footer uses the merchant's own links when set", () => {
    state.home = false;
    state.theme.settings.footer_links = [{ title: 'الشروط والأحكام', url: '/terms' }];
    const { container } = renderFooter();
    const links = container.querySelectorAll('.rk2-footer__compact-link');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/terms');
  });

  it('the account sheet keeps its widgets on any page', () => {
    state.home = false;
    const sheet = renderFooter(true).container;
    expect(sheet.querySelector('.rk2-footer')).toBeNull();
    expect(sheet.querySelector('footer')).toBeNull();
  });

  it('is the default when footer_style was never saved; classic only when picked, and in the account sheet', () => {
    state.theme = { settings: {} };
    expect(renderFooter().container.querySelector('.rk2-footer')).toBeTruthy();
    state.theme = { settings: { footer_style: 'classic' } };
    expect(renderFooter().container.querySelector('.rk2-footer')).toBeNull();
    state.theme = { settings: { footer_style: 'rukn' } };
    const sheet = renderFooter(true).container;
    expect(sheet.querySelector('.rk2-footer')).toBeNull();
    expect(sheet.querySelector('footer')).toBeNull();
  });

  it("does not ask for the menu when the merchant's own links are set", async () => {
    state.theme.settings.footer_links = [{ title: 'الشروط والأحكام', url: '/terms' }];
    const { container } = renderFooter();
    expect(container.querySelectorAll('.rk2-footer__link')).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 20));
    expect(state.menuCalls).toBe(0);
  });

  it('shows only the contact details the store has; no WhatsApp button without a number', () => {
    const { container } = renderFooter();
    expect(container.querySelector('.rk2-footer__btn--whatsapp')).toBeNull();
    expect(container.querySelector('.rk2-footer__btn--phone')?.getAttribute('href')).toBe('tel:920000000');
    expect(container.querySelector('.rk2-footer__contact-list')).toBeNull();
  });

  it("prefers the theme's phone / WhatsApp, else the store's, and shows the address", () => {
    state.store.contacts = { phone: '920000000', whatsapp: '966511111111', email: 'hi@store.sa' };
    state.theme.settings = {
      footer_style: 'rukn',
      footer_phone: '+966 53 866 0577',
      footer_address: 'الرياض',
    };
    const { container } = renderFooter();
    expect(container.querySelector('.rk2-footer__btn--phone')?.getAttribute('href')).toBe('tel:+966538660577');
    expect(container.querySelector('.rk2-footer__btn--whatsapp')?.getAttribute('href')).toBe('https://wa.me/966511111111');
    expect(container.querySelector('.rk2-footer__contact-list')?.textContent).toContain('hi@store.sa');
    expect(container.querySelector('.rk2-footer__contact-list')?.textContent).toContain('الرياض');
  });

  it("shows the store's real registrations only", () => {
    expect(renderFooter().container.querySelector('.rk2-footer__official')).toBeNull();
    state.store.settings = { commercial_number: '1010639641', tax: { number: '300000000000003' } };
    const { container } = renderFooter();
    const official = container.querySelector('.rk2-footer__official');
    expect(official?.textContent).toContain('1010639641');
    expect(official?.textContent).toContain('300000000000003');
  });

  it('shows no store features until the merchant turns them on and writes them', () => {
    state.theme.settings.footer_features = [{ title: 'دفع آمن', icon: 'shield' }];
    expect(renderFooter().container.querySelector('.rk2-footer__features')).toBeNull();
    state.theme.settings.footer_features_enabled = true;
    state.theme.settings.footer_features = [
      { title: 'دفع آمن', icon: 'shield' },
      { title: 'مخفية', enabled: false },
      { icon: 'gift' },
    ];
    const items = renderFooter().container.querySelectorAll('.rk2-footer__feature');
    expect([...items].map((i) => i.textContent)).toEqual(['دفع آمن']);
  });

  it('writes the current year and the store name in the copyright', () => {
    const { container } = renderFooter();
    const text = container.querySelector('.rk2-footer__copyright')?.textContent ?? '';
    expect(text).toContain(String(new Date().getFullYear()));
    expect(text).toContain('ركن');
  });

  it('drops the skyline when the merchant turns it off', () => {
    expect(renderFooter().container.querySelector('.rk2-footer__skyline')).not.toBeNull();
    state.theme.settings.footer_skyline = false;
    expect(renderFooter().container.querySelector('.rk2-footer__skyline')).toBeNull();
  });
});
