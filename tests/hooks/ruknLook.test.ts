import { describe, it, expect, vi } from 'vitest';

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({ useTwilight: () => ({}) }));
vi.mock('@tanstack/react-router', () => ({ useRouterState: () => false }));

const { ruknLook } = await import('../../app/hooks/useRuknChrome');

describe('ruknLook', () => {
  it('is the whole Rukn look for a store that never saved these settings (the theme default)', () => {
    expect(ruknLook({})).toEqual({ header: true, footer: true, bar: true });
    expect(ruknLook(undefined)).toEqual({ header: true, footer: true, bar: true });
  });

  it('keeps one consistent classic look when the header is classic and the rest is unset', () => {
    expect(ruknLook({ header_style: 'classic' })).toEqual({ header: false, footer: false, bar: false });
    // the Rukn header is a lite-layout header: a saved default layout keeps the classic one
    expect(ruknLook({ header_layout: 'default' })).toEqual({ header: false, footer: false, bar: false });
  });

  it("keeps each explicit choice of the merchant's", () => {
    expect(ruknLook({ footer_style: 'classic', mobile_bar_style: 'classic' })).toEqual({
      header: true,
      footer: false,
      bar: false,
    });
    expect(ruknLook({ header_style: 'classic', footer_style: 'rukn', mobile_bar_style: 'rukn' })).toEqual({
      header: false,
      footer: true,
      bar: true,
    });
  });
});
