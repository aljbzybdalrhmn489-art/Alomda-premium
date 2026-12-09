import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

let store: Record<string, unknown> = {};
let theme: Record<string, unknown> | undefined;
let cats: unknown[] | undefined = [];
const queryEnabled: boolean[] = [];
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({ useTranslation: () => ({ t: (_k: string, f?: string) => f ?? _k }) }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({ useTwilight: () => ({ store, theme }) }));
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: { list: () => ({ queryKey: ['categories'] }) } } }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: React.ReactNode; className?: string }) => <a href={to} className={className}>{children}</a>,
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: (o: { enabled: boolean }) => {
    queryEnabled.push(o.enabled);
    return { data: o.enabled ? cats : undefined, isPending: o.enabled && cats === undefined };
  },
}));
vi.mock('../../../app/components/home/rukn/BarcodeScanner', () => ({ default: () => <div role="dialog">scanner</div> }));

import { RuknSearch, quickLinks } from '../../../app/components/home/rukn/RuknSearch';

const on = { features: ['bullet-delivery-v2'], settings: { bullet_delivery: { enabled: true } } };
const category = (id: number, name: string) => ({ id, id_: id, name, url: `https://s/${name}/c${id}` });

beforeEach(() => {
  store = {};
  theme = undefined;
  cats = [category(1, 'عطور'), category(2, 'مكياج')];
  queryEnabled.length = 0;
});

describe('RuknSearch', () => {
  it('hides the delivery bar when the store has no delivery picker', () => {
    render(<RuknSearch data={{}} />);
    expect(screen.queryByText('Choose delivery location')).toBeNull();
  });

  it("asks to choose a location, and opens Salla's picker", () => {
    store = on;
    const emit = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { emit, dispatch: vi.fn() } };
    render(<RuknSearch data={{}} />);
    fireEvent.click(screen.getByText('Choose delivery location'));
    expect(emit).toHaveBeenCalledWith('salla::bullet-delivery.modal.open.requested');
  });

  it("shows the location Salla knows, and the one the shopper confirms", () => {
    store = { ...on, shipping: { delivery_location: { city: 'الرياض' } } };
    render(<RuknSearch data={{}} />);
    expect(screen.getByText('الرياض')).toBeTruthy();
    fireEvent(window, new CustomEvent('headerContextUpdate', { detail: { display_text: 'التوصيل إلى: جدة' } }));
    expect(screen.getByText('جدة')).toBeTruthy();
  });

  it("hides its own entry when Salla's header button is on (one entry point)", () => {
    store = { features: ['bullet-delivery-v2'], settings: { bullet_delivery: { enabled: true, header_access_point: true } } };
    render(<RuknSearch data={{}} />);
    expect(screen.queryByText('Choose delivery location')).toBeNull();
  });

  it('marks its entry for wider screens only under the rukn header (phones use the header one)', () => {
    store = on;
    theme = { settings: { header_style: 'rukn' } };
    render(<RuknSearch data={{}} />);
    expect(screen.getByText('Choose delivery location').closest('button')?.className).toContain('rk2-delivery--wide');
  });

  it('respects the merchant switch for the delivery bar', () => {
    store = on;
    render(<RuknSearch data={{ show_delivery: false }} />);
    expect(screen.queryByText('Choose delivery location')).toBeNull();
  });

  it('opens the scanner only on tap, and can be turned off', async () => {
    const { rerender } = render(<RuknSearch data={{}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByLabelText('Scan a product barcode'));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    rerender(<RuknSearch data={{ show_scanner: false }} />);
    expect(screen.queryByLabelText('Scan a product barcode')).toBeNull();
  });

  it('lists Offers then the store categories as quick links', () => {
    render(<RuknSearch data={{}} />);
    const links = screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual([['Offers', '/offers'], ['عطور', 'https://s/عطور/c1'], ['مكياج', 'https://s/مكياج/c2']]);
  });

  it('does not fetch categories for custom links or when off', () => {
    render(<RuknSearch data={{ quick_links_source: 'off' }} />);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(queryEnabled.at(-1)).toBe(false);
  });
});

describe('quickLinks', () => {
  it('keeps custom rows that have a title and a link', () => {
    const data = {
      quick_links_source: 'custom',
      quick_links_offers: false,
      quick_links: [
        { 'quick_links.title': 'هدايا', 'quick_links.url': { type: 'custom', url: '/gifts' } },
        { 'quick_links.title': '', 'quick_links.url': { type: 'custom', url: '/x' } },
      ],
    };
    expect(quickLinks(data, undefined, 'Offers').map((l) => l.title)).toEqual(['هدايا']);
  });
});
