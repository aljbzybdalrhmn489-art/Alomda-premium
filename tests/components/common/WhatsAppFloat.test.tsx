import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { WhatsAppFloat } from '../../../app/components/common/WhatsAppFloat';
import { CART_ROUTE_ID, HOME_ROUTE_ID } from '../../../app/lib/routeIds';

const state = {
  routeIds: [] as string[],
  settings: {} as Record<string, unknown>,
  contacts: {} as Record<string, unknown>,
};

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: { matches: { routeId: string }[] }) => unknown }) =>
    select({ matches: state.routeIds.map((routeId) => ({ routeId })) }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { contacts: state.contacts }, theme: { settings: state.settings } }),
}));

const link = () => render(<WhatsAppFloat />).container.querySelectorAll<HTMLAnchorElement>('a.wa-float');
const DEFAULT_TEXT = encodeURIComponent('Hello, I would like to ask about your products');

beforeEach(() => {
  state.routeIds = [HOME_ROUTE_ID];
  state.settings = {};
  state.contacts = {};
});

describe('WhatsAppFloat', () => {
  it('renders nothing without a store WhatsApp number (none is made up)', () => {
    expect(link()).toHaveLength(0);
    state.contacts = { mobile: '920000000', phone: '920000000' };
    expect(link()).toHaveLength(0);
  });

  it('renders nothing for a local number with no country code', () => {
    state.settings = { footer_whatsapp: '0500000000' };
    expect(link()).toHaveLength(0);
  });

  it("opens the store's chat from the store contacts, with the default message, in a new tab", () => {
    state.contacts = { whatsapp: '+966 50 000 0000' };
    const [a] = link();
    expect(a.getAttribute('href')).toBe(`https://wa.me/966500000000?text=${DEFAULT_TEXT}`);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a.getAttribute('aria-label')).toBe('Chat with us on WhatsApp');
  });

  it("prefers the theme's number and the merchant's own message", () => {
    state.contacts = { whatsapp: '966511111111' };
    state.settings = { footer_whatsapp: '966522222222', whatsapp_message: '  Hi there ' };
    expect(link()[0].getAttribute('href')).toBe('https://wa.me/966522222222?text=Hi%20there');
  });

  it('is one button, left out of the cart and when the merchant turns it off', () => {
    state.contacts = { whatsapp: '966500000000' };
    expect(link()).toHaveLength(1);
    state.routeIds = [CART_ROUTE_ID];
    expect(link()).toHaveLength(0);
    state.routeIds = [HOME_ROUTE_ID];
    state.settings = { whatsapp_float: false };
    expect(link()).toHaveLength(0);
  });
});
