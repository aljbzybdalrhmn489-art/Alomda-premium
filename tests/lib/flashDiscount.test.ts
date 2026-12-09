import { describe, expect, it } from 'vitest';
import { endingSoon, parseDiscountEnd, toCountDownDate } from '../../app/lib/flashDiscount';

describe('parseDiscountEnd', () => {
  it('reads a bare date-time as Saudi time', () => {
    expect(parseDiscountEnd('2026-12-10 18:30:00')).toBe(Date.parse('2026-12-10T15:30:00Z'));
    expect(parseDiscountEnd('2026-12-10 18:30')).toBe(Date.parse('2026-12-10T15:30:00Z'));
  });

  it('reads a bare date as the end of that day', () => {
    expect(parseDiscountEnd('2026-12-10')).toBe(Date.parse('2026-12-10T20:59:59Z'));
  });

  it('keeps an explicit zone', () => {
    expect(parseDiscountEnd('2026-12-10T10:00:00Z')).toBe(Date.parse('2026-12-10T10:00:00Z'));
  });

  it('has no end for missing or unreadable values', () => {
    for (const v of [null, undefined, '', '  ', 'soon', 42]) expect(parseDiscountEnd(v)).toBeNull();
  });
});

describe('toCountDownDate', () => {
  it('writes the time back in Saudi time', () => {
    expect(toCountDownDate(Date.parse('2026-12-10T15:30:05Z'))).toBe('2026-12-10 18:30:05');
  });
});

describe('endingSoon', () => {
  const now = Date.parse('2026-12-08T09:00:00Z'); // 12:00 in Riyadh
  const p = (id: number, discount_ends: string | null, is_on_sale = true) => ({ id, is_on_sale, discount_ends });

  it('keeps on-sale products ending inside the window, soonest first', () => {
    const list = [
      p(1, '2026-12-12 12:00:00'),
      p(2, '2026-12-09 12:00:00'),
      p(3, '2026-12-30 12:00:00'), // beyond 7 days
      p(4, '2026-12-07 12:00:00'), // already ended
      p(5, null), // no end date: never a flash deal
      p(6, '2026-12-10 12:00:00', false), // not on sale
    ];
    expect(endingSoon(list, 7, now).map((x) => x.product.id)).toEqual([2, 1]);
  });

  it('is empty when the store sets no end dates', () => {
    expect(endingSoon([p(1, null), p(2, null)], 30, now)).toEqual([]);
  });
});
