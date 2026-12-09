import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MobilePageTitleBar } from '../../../app/components/layout/MobilePageTitleBar';

const state = {
  routeIds: [] as string[],
  title: 'Cart' as string | undefined,
  settings: {} as Record<string, unknown>,
};

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({
    select,
  }: {
    select: (s: { matches: { routeId: string; loaderData?: unknown }[] }) => unknown;
  }) =>
    select({
      matches: state.routeIds.map((routeId) => ({
        routeId,
        loaderData: { page: { title: state.title } },
      })),
    }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings: state.settings } }),
}));

beforeEach(() => {
  state.routeIds = [];
  state.title = 'Cart';
  state.settings = { header_style: 'classic' };
});

describe('MobilePageTitleBar', () => {
  it('renders the route page title on an inner page', () => {
    state.routeIds = ['/{-$locale}/cart'];
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title__text')?.textContent).toBe('Cart');
  });

  it('renders nothing on the home page, decided from route match state (SSR-safe)', () => {
    state.routeIds = ['/{-$locale}/'];
    state.title = 'Home';
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title')).toBeNull();
  });

  it('renders nothing on the product page', () => {
    state.routeIds = ['/{-$locale}/$slug/p{$id}'];
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title')).toBeNull();
  });

  it('gives way to the purple title band on category pages with the rukn header', () => {
    state.routeIds = ['/{-$locale}/$slug/c{$id}'];
    state.title = 'Skin care';
    expect(
      render(<MobilePageTitleBar />).container.querySelector('.mobile-page-title__text')?.textContent
    ).toBe('Skin care');

    state.settings = { header_style: 'rukn' };
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title')).toBeNull();
  });

  it('keeps the title bar on other pages with the rukn header', () => {
    state.settings = { header_style: 'rukn' };
    state.routeIds = ['/{-$locale}/wishlist'];
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title__text')?.textContent).toBe('Cart');
  });

  it('steps aside on the cart with the rukn header (the cart has its own)', () => {
    state.settings = { header_style: 'rukn' };
    state.routeIds = ['/{-$locale}/cart'];
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title')).toBeNull();
  });

  it("keeps the bar on the Rukn brands page, its title as plain text: the page's own <h1> names it", () => {
    state.settings = { header_style: 'rukn' };
    state.routeIds = ['/{-$locale}/brands'];
    state.title = 'Brands';
    const { container } = render(<MobilePageTitleBar />);
    const title = container.querySelector('.mobile-page-title__text');
    expect(title?.textContent).toBe('Brands');
    expect(title?.tagName).toBe('P');
    expect(container.querySelector('h1')).toBeNull();
    expect(container.querySelector('.mobile-page-title__back')).not.toBeNull();
  });

  it('keeps the <h1> on the brands page with the classic header, and on other Rukn pages', () => {
    state.routeIds = ['/{-$locale}/brands'];
    state.title = 'Brands';
    expect(render(<MobilePageTitleBar />).container.querySelector('h1.mobile-page-title__text')?.textContent).toBe('Brands');

    state.settings = { header_style: 'rukn' };
    for (const routeId of ['/{-$locale}/search', '/{-$locale}/products', '/{-$locale}/wishlist']) {
      state.routeIds = [routeId];
      expect(render(<MobilePageTitleBar />).container.querySelector('h1.mobile-page-title__text')).not.toBeNull();
    }
  });

  it('keeps the title bar on the cart with the classic header', () => {
    state.settings = { header_style: 'classic' };
    state.routeIds = ['/{-$locale}/cart'];
    const { container } = render(<MobilePageTitleBar />);
    expect(container.querySelector('.mobile-page-title__text')?.textContent).toBe('Cart');
  });
});
