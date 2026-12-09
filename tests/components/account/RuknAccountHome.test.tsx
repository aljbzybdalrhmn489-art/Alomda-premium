import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const state = vi.hoisted(() => ({
  user: { isLoggedIn: true, data: null as Record<string, unknown> | null },
  store: {} as Record<string, unknown>,
  summary: {} as Record<string, unknown>,
  delivery: false,
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useUser', () => ({ useUser: () => state.user }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store, currency: { code: 'SAR' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (n: number) => <span data-testid="money">{`${n} SAR`}</span> }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ useNumber: () => ({ format: (n: number) => String(n) }) }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, f: string) => f, languageName: 'العربية' }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, ...rest }: Record<string, unknown>) => (
    <a href={String(to)} {...(rest as Record<string, unknown>)}>
      {children as React.ReactNode}
    </a>
  ),
}));
vi.mock('@salla.sa/twilight-components-react/skeletons', () => ({
  Pulse: () => <span data-testid="pulse" />,
}));
vi.mock('../../../app/components/common', () => ({
  BottomSheet: ({ open, title, children }: { open: boolean; title: string; children: React.ReactNode }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ) : null,
}));
vi.mock('../../../app/components/layout/Footer', () => ({ Footer: () => <div data-testid="footer" /> }));
vi.mock('../../../app/components/layout/MobileAccountSheet', () => ({
  ContactsList: () => <div data-testid="contacts" />,
  hasContacts: (c: Record<string, string> | undefined) => !!c && Object.values(c).some(Boolean),
}));
vi.mock('../../../app/hooks/useAccountSummary', () => ({ useAccountSummary: () => state.summary }));
const openDeliveryPicker = vi.fn();
vi.mock('../../../app/lib/delivery', () => ({
  deliveryPickerEnabled: () => state.delivery,
  openDeliveryPicker: () => openDeliveryPicker(),
}));
const openStoreSwitcher = vi.fn();
vi.mock('../../../app/lib/storeSwitchers', () => ({ openStoreSwitcher: (s: string) => openStoreSwitcher(s) }));

import { RuknAccountHome } from '../../../app/components/account/RuknAccountHome';

const done = <T,>(data: T) => ({ isPending: false, data });

beforeEach(() => {
  state.user = {
    isLoggedIn: true,
    data: { first_name: 'سارة', last_name: 'العتيبي', mobile: '+966500000000', avatar: 'https://cdn.salla.sa/images/avatar.png' },
  };
  state.store = { features: [], settings: {}, contacts: {} };
  state.delivery = false;
  state.summary = {
    orders: done({ count: 12, more: false }),
    favourites: done({ count: 150, more: true }),
    balance: { isPending: true, data: undefined },
    walletShown: false,
  };
  openDeliveryPicker.mockClear();
  openStoreSwitcher.mockClear();
});
afterEach(() => {
  cleanup();
  delete (window as unknown as { salla?: unknown }).salla;
});

describe('RuknAccountHome', () => {
  it("welcomes the customer with their own name and mobile, and Salla's generic avatar as our icon", () => {
    render(<RuknAccountHome />);
    const card = screen.getByTestId('account-home-welcome');
    expect(card.textContent).toContain('سارة العتيبي');
    expect(card.textContent).toContain('+966500000000');
    expect(card.querySelector('img')).toBeNull();
    // no made-up status badge
    expect(card.textContent).not.toMatch(/VIP|مميز/);
  });

  it("shows the customer's own photo when they set one", () => {
    (state.user.data as Record<string, unknown>).avatar = 'https://cdn.salla.sa/u/me.jpg';
    render(<RuknAccountHome />);
    expect(screen.getByTestId('account-home-welcome').querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.salla.sa/u/me.jpg'
    );
  });

  it("orders and wishlist show Salla's counts and link to their pages; no wallet card without wallets", () => {
    render(<RuknAccountHome />);
    const orders = screen.getByTestId('account-stat-orders');
    expect(orders.getAttribute('href')).toBe('/account/orders');
    expect(orders.textContent).toContain('12');
    const wish = screen.getByTestId('account-stat-wishlist');
    expect(wish.getAttribute('href')).toBe('/account/wishlist');
    expect(wish.textContent).toContain('150+');
    expect(screen.queryByTestId('account-stat-wallet')).toBeNull();
  });

  it('the wallet card appears only where the store has wallets, with the real balance', () => {
    state.summary = { ...state.summary, walletShown: true, balance: done(240.5) };
    render(<RuknAccountHome />);
    const wallet = screen.getByTestId('account-stat-wallet');
    expect(wallet.getAttribute('href')).toBe('/account/wallet');
    expect(wallet.textContent).toContain('240.5 SAR');
  });

  it('a count still loading shows a placeholder, a failed one shows nothing', () => {
    state.summary = { ...state.summary, orders: { isPending: true }, favourites: { isPending: false, data: undefined } };
    render(<RuknAccountHome />);
    expect(screen.getByTestId('account-stat-orders').querySelector('[data-testid="pulse"]')).not.toBeNull();
    expect(screen.getByTestId('account-stat-wishlist').querySelector('.rk2-acc-stat__value')?.textContent).toBe('');
  });

  it('lists only the links the store supports, in order, ending with logout', () => {
    render(<RuknAccountHome />);
    const keys = [...document.querySelectorAll('[data-testid^="account-row-"]')].map((el) =>
      el.getAttribute('data-testid')!.replace('account-row-', '')
    );
    expect(keys).toEqual(['profile', 'about', 'notifications', 'logout']);
  });

  it('adds addresses, language, currency, support, settings and loyalty when the store has them', () => {
    state.delivery = true;
    state.store = {
      features: ['salla-account', 'loyalty-system'],
      settings: { is_multilingual: true, currencies_enabled: true },
      contacts: { whatsapp: '+966500000001' },
    };
    render(<RuknAccountHome />);
    const keys = [...document.querySelectorAll('[data-testid^="account-row-"]')].map((el) =>
      el.getAttribute('data-testid')!.replace('account-row-', '')
    );
    expect(keys).toEqual([
      'profile', 'addresses', 'language', 'currency', 'support', 'about', 'settings', 'notifications', 'loyalty', 'logout',
    ]);
    expect(screen.getByTestId('account-row-profile').getAttribute('href')).toBe('/account/profile');
    expect(screen.getByTestId('account-row-settings').getAttribute('href')).toBe('/account/settings');

    fireEvent.click(screen.getByTestId('account-row-addresses'));
    expect(openDeliveryPicker).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('account-row-language'));
    expect(openStoreSwitcher).toHaveBeenCalledWith('language');
    fireEvent.click(screen.getByTestId('account-row-support'));
    expect(screen.getByTestId('contacts')).toBeTruthy();
  });

  it('about the store opens the footer widgets in a sheet', () => {
    render(<RuknAccountHome />);
    expect(screen.queryByTestId('footer')).toBeNull();
    fireEvent.click(screen.getByTestId('account-row-about'));
    expect(screen.getByTestId('footer')).toBeTruthy();
  });

  it("logout is Salla's own", () => {
    const logout = vi.fn();
    (window as unknown as { salla: unknown }).salla = { auth: { logout } };
    render(<RuknAccountHome />);
    fireEvent.click(screen.getByTestId('account-row-logout'));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("a guest gets a login prompt that opens Salla's login, and no customer data", () => {
    state.user = { isLoggedIn: false, data: null };
    const dispatch = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { dispatch } };
    render(<RuknAccountHome />);
    expect(screen.queryByTestId('account-stat-orders')).toBeNull();
    expect(screen.queryByTestId('account-row-logout')).toBeNull();
    fireEvent.click(screen.getByTestId('account-home-login'));
    expect(dispatch).toHaveBeenCalledWith('login::open');
  });
});
