import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { RuknWelcome } from '../../../app/components/home/luxury/RuknWelcome';

const user = { isLoggedIn: false };
const store: { name: string; settings: { is_multilingual: boolean } } = {
  name: 'ركن روائع الخليج',
  settings: { is_multilingual: true },
};

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string) => fallback ?? _key,
    languageName: 'العربية',
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useUser', () => ({
  useUser: () => user,
}));
vi.mock('@salla.sa/twilight-theme-engine/utils/cdn-image', () => ({
  getCdnImageUrl: (src?: string) => src,
  getCdnImageSrcSet: () => undefined,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));
const openStoreSwitcher = vi.fn();
vi.mock('../../../app/lib/storeSwitchers', () => ({
  openStoreSwitcher: (s: string) => openStoreSwitcher(s),
}));

const dispatch = vi.fn();

beforeEach(() => {
  user.isLoggedIn = false;
  store.settings.is_multilingual = true;
  dispatch.mockReset();
  openStoreSwitcher.mockReset();
  (window as unknown as { salla: unknown }).salla = { event: { dispatch } };
});

const full = {
  brand_name: 'ركن روائع الخليج',
  brand_latin: "RUKN RAWA'E AL-KHALEEJ",
  tagline: 'للعناية والتجميل',
  image: 'a.jpg',
  image_2: 'b.jpg',
  title: 'منصة متكاملة لجمالك',
  categories_text: 'عناية بالبشرة | مكياج | عطور أصلية',
  position: 1,
};

describe('RuknWelcome', () => {
  it('renders the brand, headline, categories and photo stage', () => {
    const { container } = render(<RuknWelcome data={full} />);
    expect(container.querySelector('.rk-welcome__name')?.textContent).toBe('ركن روائع الخليج');
    expect(container.querySelector('.rk-welcome__latin')?.textContent).toBe("RUKN RAWA'E AL-KHALEEJ");
    expect(container.querySelector('h2')?.textContent).toBe('منصة متكاملة لجمالك');
    const cats = [...container.querySelectorAll('.rk-welcome__cat')].map((li) => li.textContent);
    expect(cats).toEqual(['عناية بالبشرة', 'مكياج', 'عطور أصلية']);
    const imgs = container.querySelectorAll('.rk-welcome__img');
    expect(imgs).toHaveLength(2);
    expect(imgs[0].getAttribute('loading')).toBe('eager');
    expect(imgs[1].getAttribute('loading')).toBe('lazy');
    expect(container.querySelector('svg.rk-welcome__logo')).not.toBeNull();
  });

  it('switches slides from the dots', () => {
    const { container } = render(<RuknWelcome data={full} />);
    const dots = container.querySelectorAll<HTMLButtonElement>('.rk-welcome__dot');
    expect(dots).toHaveLength(2);
    fireEvent.click(dots[1]);
    expect(container.querySelectorAll('.rk-welcome__img')[1].classList.contains('is-active')).toBe(true);
  });

  it('links shop to the products page and opens the Salla login modal for both auth actions', () => {
    const { container, getByText } = render(<RuknWelcome data={full} />);
    const shop = container.querySelector('.rk-welcome__btn--gold');
    expect(shop?.getAttribute('href')).toBe('/products');
    expect(shop?.textContent).toBe('Shop now');
    fireEvent.click(getByText('Login'));
    fireEvent.click(getByText('Create a new account'));
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenCalledWith('login::open');
  });

  it('opens the language switcher only for a multilingual store', () => {
    const { container, rerender } = render(<RuknWelcome data={full} />);
    fireEvent.click(container.querySelector('.rk-welcome__lang')!);
    expect(openStoreSwitcher).toHaveBeenCalledWith('language');
    store.settings.is_multilingual = false;
    rerender(<RuknWelcome data={{ ...full, title: 'x' }} />);
    expect(container.querySelector('.rk-welcome__lang')).toBeNull();
  });

  it('shows the account link for a logged-in customer', () => {
    user.isLoggedIn = true;
    const { container } = render(<RuknWelcome data={full} />);
    expect(container.querySelector('.rk-welcome__register')).toBeNull();
    expect(container.querySelector('.rk-welcome__btn--outline')?.getAttribute('href')).toBe(
      '/account/profile'
    );
  });

  it('prefers linked categories and falls back to the store name without inventing content', () => {
    const { container } = render(
      <RuknWelcome
        data={{
          categories: [{ 'categories.title': 'مكياج', 'categories.url': { url: '/makeup' } }],
          categories_text: 'ignored',
          show_auth: false,
        }}
      />
    );
    expect(container.querySelector('.rk-welcome__name')?.textContent).toBe('ركن روائع الخليج');
    expect(container.querySelector('.rk-welcome__cat a')?.getAttribute('href')).toBe('/makeup');
    expect(container.querySelector('.rk-welcome__stage')).toBeNull();
    expect(container.querySelector('h2')).toBeNull();
    expect(container.querySelectorAll('.rk-welcome__btn')).toHaveLength(1);
  });
  it("adopts the photo's own shape on load and applies the chosen focus point", () => {
    const { container } = render(
      <RuknWelcome data={{ ...full, image_position: [{ value: 'top' }] }} />
    );
    const stage = container.querySelector<HTMLElement>('.rk-welcome__stage')!;
    expect(stage.classList.contains('rk-welcome__stage--focus-top')).toBe(true);
    expect(stage.style.getPropertyValue('--rkw-ratio')).toBe((1200 / 660).toFixed(4));

    const img = container.querySelector<HTMLImageElement>('.rk-welcome__img')!;
    Object.defineProperty(img, 'naturalWidth', { value: 1600, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: 1000, configurable: true });
    Object.defineProperty(img, 'complete', { value: true, configurable: true });
    fireEvent.load(img);
    expect(stage.style.getPropertyValue('--rkw-ratio')).toBe('1.6000');

    // An extreme portrait upload is clamped so it cannot swallow the screen.
    Object.defineProperty(img, 'naturalHeight', { value: 4000 });
    fireEvent.load(img);
    expect(stage.style.getPropertyValue('--rkw-ratio')).toBe('0.9000');
  });

  it('falls back to a centred focus for an unknown value', () => {
    const { container } = render(<RuknWelcome data={{ ...full, image_position: 'diagonal' }} />);
    expect(
      container.querySelector('.rk-welcome__stage')?.classList.contains('rk-welcome__stage--focus-center')
    ).toBe(true);
  });
});
