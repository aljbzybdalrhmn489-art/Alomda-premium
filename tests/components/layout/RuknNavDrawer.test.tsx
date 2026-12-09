import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';

const state = vi.hoisted(() => ({
  user: { isLoggedIn: false, data: null as Record<string, unknown> | null },
  store: {} as Record<string, unknown>,
  links: [] as { title: string; url: string; icon: string }[],
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useUser', () => ({ useUser: () => state.user }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store, theme: { settings: {} } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, f: string) => f }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, ...rest }: Record<string, unknown>) => (
    <a href={String(to)} {...(rest as Record<string, unknown>)}>
      {children as React.ReactNode}
    </a>
  ),
  Image: () => <img alt="" />,
}));
vi.mock('@salla.sa/twilight-components-react/social', () => ({
  SallaSocial: () => <div data-testid="social" />,
}));
vi.mock('../../../app/components/layout/MobileAccountSheet', () => ({
  ContactsList: () => <div data-testid="contacts" />,
  hasContacts: (c: Record<string, string> | undefined) => !!c && Object.values(c).some(Boolean),
}));
vi.mock('../../../app/components/layout/RuknFooter', () => ({
  useFooterLinks: () => state.links,
}));
// The real transition, without its timers: mounted and entered while open.
vi.mock('../../../app/components/layout/HeaderNav', () => ({
  NavFooter: () => <div data-testid="switchers" />,
  useDrawerTransition: (open: boolean) => ({
    rootRef: { current: null },
    mounted: open,
    entered: open,
    itemsIn: open,
  }),
}));

import { RuknNavDrawer, splitImportantLinks } from '../../../app/components/layout/RuknNavDrawer';

const dispatch = vi.fn();
const logout = vi.fn();

beforeEach(() => {
  state.user = { isLoggedIn: false, data: null };
  state.store = { name: 'ركن', contacts: {}, social: {} };
  state.links = [];
  dispatch.mockClear();
  logout.mockClear();
  (window as unknown as { salla: unknown }).salla = { event: { dispatch }, auth: { logout } };
  window.matchMedia = ((q: string) => ({
    matches: true,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  delete (window as unknown as { salla?: unknown }).salla;
});

describe('RuknNavDrawer', () => {
  it('renders nothing while closed', () => {
    render(<RuknNavDrawer open={false} onClose={() => {}} />);
    expect(screen.queryByTestId('rk2-drawer')).toBeNull();
  });

  it('is a modal dialog with the main pages', () => {
    render(<RuknNavDrawer open onClose={() => {}} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('rk2-drawer-row-home').getAttribute('href')).toBe('/');
    expect(screen.getByTestId('rk2-drawer-row-categories').getAttribute('href')).toBe('/categories');
    expect(screen.getByTestId('rk2-drawer-row-brands').getAttribute('href')).toBe('/brands');
    expect(screen.getByTestId('rk2-drawer-row-offers').getAttribute('href')).toBe('/offers');
    expect(screen.getByTestId('rk2-drawer-row-account').getAttribute('href')).toBe('/account/home');
    // Language / branch / currency (each only when the store has it) stay reachable.
    expect(screen.getByTestId('switchers')).toBeTruthy();
  });

  it('guest: login card opens Salla login; customer pages ask to log in; no logout', () => {
    const onClose = vi.fn();
    render(<RuknNavDrawer open onClose={onClose} />);
    fireEvent.click(screen.getByTestId('rk2-drawer-login'));
    expect(onClose).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith('login::open');
    dispatch.mockClear();
    fireEvent.click(screen.getByTestId('rk2-drawer-row-orders'));
    expect(dispatch).toHaveBeenCalledWith('login::open');
    expect(screen.getByTestId('rk2-drawer-row-wishlist').tagName).toBe('BUTTON');
    expect(screen.queryByTestId('rk2-drawer-logout')).toBeNull();
  });

  it('customer: name, real photo, account link, page links and Salla logout', () => {
    state.user = {
      isLoggedIn: true,
      data: { first_name: 'سارة', last_name: 'العتيبي', avatar: 'https://cdn.example/u.jpg' },
    };
    const onClose = vi.fn();
    render(<RuknNavDrawer open onClose={onClose} />);
    expect(screen.getByTestId('rk2-drawer-welcome').textContent).toContain('سارة العتيبي');
    // Portalled to <body>.
    expect(document.querySelector('.rk2-drawer__avatar img')?.getAttribute('src')).toBe(
      'https://cdn.example/u.jpg'
    );
    expect(screen.getByTestId('rk2-drawer-account').getAttribute('href')).toBe('/account/home');
    expect(screen.getByTestId('rk2-drawer-row-orders').getAttribute('href')).toBe('/account/orders');
    expect(screen.getByTestId('rk2-drawer-row-wishlist').getAttribute('href')).toBe(
      '/account/wishlist'
    );
    fireEvent.click(screen.getByTestId('rk2-drawer-logout'));
    expect(logout).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  it("Salla's generic avatar is drawn as the icon", () => {
    state.user = { isLoggedIn: true, data: { avatar: 'https://cdn.salla.sa/images/avatar.png' } };
    render(<RuknNavDrawer open onClose={() => {}} />);
    expect(document.querySelector('.rk2-drawer__avatar svg')).not.toBeNull();
    expect(document.querySelector('.rk2-drawer__avatar img')).toBeNull();
  });

  it('leaves out service, FAQ, policies and social when the store has none', () => {
    render(<RuknNavDrawer open onClose={() => {}} />);
    expect(screen.queryByTestId('rk2-drawer-row-support')).toBeNull();
    expect(screen.queryByTestId('rk2-drawer-row-faq')).toBeNull();
    expect(screen.queryByTestId('rk2-drawer-row-policies')).toBeNull();
    expect(screen.queryByTestId('social')).toBeNull();
  });

  it("shows the store's contacts, FAQ page, policies and social accounts", () => {
    state.store = {
      contacts: { mobile: '+966500000000' },
      social: { instagram: 'https://instagram.com/x', twitter: '' },
    };
    state.links = [
      { title: 'سياسة الخصوصية', url: '/privacy/page-1', icon: 'privacy' },
      { title: 'الأسئلة الشائعة', url: '/faq/page-2', icon: 'faq' },
      { title: 'سياسة الاسترجاع', url: '/returns/page-3', icon: 'returns' },
    ];
    render(<RuknNavDrawer open onClose={() => {}} />);
    expect(screen.getByTestId('rk2-drawer-row-faq').getAttribute('href')).toBe('/faq/page-2');

    const support = screen.getByTestId('rk2-drawer-row-support');
    expect(support.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(support);
    expect(support.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('contacts')).toBeTruthy();

    fireEvent.click(screen.getByTestId('rk2-drawer-row-policies'));
    const policyLinks = [...document.querySelectorAll('.rk2-drawer__sublink')].map((a) =>
      a.getAttribute('href')
    );
    expect(policyLinks).toEqual(['/privacy/page-1', '/returns/page-3']);
    expect(screen.getByTestId('social')).toBeTruthy();
  });

  it('closes on X, the backdrop, Escape and a link', () => {
    const onClose = vi.fn();
    const { container } = render(<RuknNavDrawer open onClose={onClose} />);
    fireEvent.click(screen.getByTestId('rk2-drawer-close'));
    fireEvent.click(container.ownerDocument.querySelector('.rk2-drawer__backdrop')!);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    fireEvent.click(screen.getByTestId('rk2-drawer-row-brands'));
    expect(onClose).toHaveBeenCalledTimes(4);
  });
});

describe('splitImportantLinks', () => {
  it('takes the FAQ page apart and keeps only policy pages under policies', () => {
    const faq = { title: 'FAQ', url: '/faq', icon: 'faq' };
    const terms = { title: 'Terms', url: '/terms', icon: 'terms' };
    const privacy = { title: 'Privacy', url: '/privacy', icon: 'privacy' };
    const blog = { title: 'Blog', url: '/blog', icon: 'blog' };
    const about = { title: 'About', url: '/about', icon: 'about' };
    expect(splitImportantLinks([terms, blog, faq, about, privacy])).toEqual({
      faq,
      policies: [terms, privacy],
    });
    expect(splitImportantLinks([blog])).toEqual({ faq: undefined, policies: [] });
  });
});
