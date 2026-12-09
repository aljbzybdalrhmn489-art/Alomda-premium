import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MobilePageTitleBar } from '../../../app/components/layout/MobilePageTitleBar';
import { RuknBrandsPage } from '../../../app/components/brands/RuknBrandsPage';

/**
 * Regression: on phones the Rukn brands page showed two visible <h1>s, the
 * mobile title bar's and the page's own (same text). The page renders both
 * here, as `ThemeLayout` does, and must give one <h1>: the page's, which is
 * also the one shown on desktop (the title bar is `md:hidden`).
 */
const settings: Record<string, unknown> = { header_style: 'rukn' };

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ matches: [{ routeId: '/{-$locale}/brands', loaderData: { page: { title: 'العلامات التجارية' } } }] }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_k: string, fallback?: string) => fallback ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({ getCdnImageUrl: (u: string) => u }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>{children}</a>
  ),
  Breadcrumb: () => null,
  NoContent: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/api/brands', () => ({ brand: { list: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined, isPending: false }) }));

const brand = { id: 1, name: 'هاي', url: 'https://s.sa/1', logo: '1.png', label: 'هاي', description: '', status: true, ar_char: 'ه', en_char: 'H' };

describe('Rukn brands page headings', () => {
  it("has one <h1>, the page's own, while the phone title bar keeps the title and back button", () => {
    const { container } = render(
      <>
        <MobilePageTitleBar />
        <main>
          <RuknBrandsPage page={{ title: 'العلامات التجارية' } as never} brands={[brand] as never} pagination={{ next: null } as never} />
        </main>
      </>
    );
    const h1s = container.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0].closest('main')).not.toBeNull();
    expect(h1s[0].textContent).toBe('العلامات التجارية');
    expect(container.querySelector('.mobile-page-title__text')?.textContent).toBe('العلامات التجارية');
    expect(container.querySelector('.mobile-page-title__back')).not.toBeNull();
  });
});
