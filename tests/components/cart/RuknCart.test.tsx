import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Cart, CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import { CartSummary } from '../../../app/components/cart/CartSummary';
import { CartItem, itemDiscountPercent } from '../../../app/components/cart/CartItem';
import { cartCountLabel } from '../../../app/components/cart/CartHeader';

const coupon = {
  value: null as string | null,
  error: null as string | null,
  loading: false,
  apply: vi.fn(async (_code: string) => true),
  remove: vi.fn(async () => true),
};
let themeSettings: Record<string, unknown> = {};
const wishlist = { has: vi.fn(() => false), toggle: vi.fn() };

vi.mock('@salla.sa/twilight-theme-engine/hooks/useCoupon', () => ({ useCoupon: () => coupon }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/HookSlot', () => ({
  HookSlot: ({ name }: { name: string }) => <i data-slot={name} />,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: themeSettings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useWishlist', () => ({ useWishlist: () => wishlist }));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  useNumber: () => ({ toArabic: String, useArabicNumerals: false, format: String }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (amount: unknown) => `SAR ${amount}` }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'ar' }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
  Image: ({ alt }: { alt?: string }) => <img alt={alt} />,
}));
vi.mock('@salla.sa/twilight-components-react/loyalty', () => ({ SallaLoyalty: () => null }));
vi.mock('@salla.sa/twilight-components-react/gifting', () => ({ SallaGifting: () => null }));
vi.mock('@salla.sa/twilight-components-react/tiered-offer', () => ({ SallaTieredOffer: () => null }));
vi.mock('@salla.sa/twilight-components-react/cart-item-offers', () => ({ SallaCartItemOffers: () => null }));

const baseCart = {
  id: 5,
  items: [],
  sub_total: 300,
  total: 276,
  total_discount: 24,
  has_shipping: false,
  real_shipping_cost: 0,
  options: [],
  coupon: null,
} as unknown as Cart;

describe('CartSummary (Rukn fork)', () => {
  let originalSalla: unknown;
  const submit = vi.fn(() => Promise.resolve());
  const notifyError = vi.fn();

  beforeEach(() => {
    coupon.value = null;
    coupon.error = null;
    coupon.loading = false;
    coupon.apply.mockClear();
    coupon.remove.mockClear();
    submit.mockClear();
    notifyError.mockClear();
    themeSettings = {};
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = {
      cart: { submit },
      notify: { error: notifyError },
      lang: { get: (k: string) => k },
    };
  });
  afterEach(() => {
    (window as { salla?: unknown }).salla = originalSalla;
    document.body.innerHTML = '';
  });

  it("shows Salla's own totals: items, discount, VAT, final total with the tax note", () => {
    const { container } = render(<CartSummary cart={baseCart} taxAmount={36} />);
    expect(container.querySelector('#sub-total')?.textContent).toContain('SAR 300');
    expect(container.querySelector('#total-discount')?.textContent).toContain('SAR 24');
    expect(container.querySelector('#tax-amount')?.textContent).toContain('SAR 36');
    expect(container.querySelector('[data-cart-total]')?.textContent).toBe('SAR 276');
    expect(screen.getByText('blocks.rukn.cart_tax_included')).toBeTruthy();
  });

  it('shows shipping only when Salla sends it, and no discount or tax rows without them', () => {
    const cart = { ...baseCart, total_discount: 0, has_shipping: true, real_shipping_cost: 25 } as Cart;
    const { container } = render(<CartSummary cart={cart} />);
    expect(container.querySelector('#shipping-cost')?.textContent).toContain('SAR 25');
    expect(container.querySelector('#total-discount')).toBeNull();
    expect(container.querySelector('#tax-amount')).toBeNull();
    expect(screen.queryByText('blocks.rukn.cart_tax_included')).toBeNull();
  });

  it('keeps every engine hook slot', () => {
    const { container } = render(<CartSummary cart={baseCart} />);
    const slots = [...container.querySelectorAll('[data-slot]')].map((n) => n.getAttribute('data-slot'));
    expect(slots).toEqual(['cart:summary.start', 'cart:submit.start', 'cart:submit.end', 'cart:summary.end']);
  });

  it('applies the typed code through useCoupon and refetches the cart', async () => {
    const onChanged = vi.fn();
    const { container } = render(<CartSummary cart={baseCart} onChanged={onChanged} />);
    fireEvent.change(container.querySelector('#coupon-input')!, { target: { value: ' SAVE10 ' } });
    fireEvent.submit(container.querySelector('.rk2-coupon')!);
    await waitFor(() => expect(coupon.apply).toHaveBeenCalledWith('SAVE10'));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it("shows Salla's error for an invalid code and does not refetch", async () => {
    coupon.apply.mockResolvedValueOnce(false);
    coupon.error = 'الكوبون غير صالح';
    const onChanged = vi.fn();
    const { container } = render(<CartSummary cart={baseCart} onChanged={onChanged} />);
    expect(container.querySelector('.rk2-coupon')?.className).toContain('is-error');
    expect(container.querySelector('#coupon-error')?.textContent).toBe('الكوبون غير صالح');
    fireEvent.change(container.querySelector('#coupon-input')!, { target: { value: 'BAD' } });
    fireEvent.submit(container.querySelector('.rk2-coupon')!);
    await waitFor(() => expect(coupon.apply).toHaveBeenCalledWith('BAD'));
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('shows the checking state while Salla validates the code', () => {
    coupon.loading = true;
    const { container } = render(<CartSummary cart={baseCart} />);
    expect(container.querySelector('.rk2-coupon')?.className).toContain('is-checking');
    expect(screen.getByText('blocks.rukn.coupon_checking')).toBeTruthy();
    expect((container.querySelector('.rk2-coupon__btn') as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the cart's applied coupon and removes it through useCoupon", async () => {
    const { container } = render(<CartSummary cart={{ ...baseCart, coupon: 'VIP' } as Cart} />);
    const input = container.querySelector('#coupon-input') as HTMLInputElement;
    expect(input.value).toBe('VIP');
    expect(input.readOnly).toBe(true);
    expect(screen.getByText('blocks.rukn.coupon_applied')).toBeTruthy();
    fireEvent.submit(container.querySelector('.rk2-coupon')!);
    await waitFor(() => expect(coupon.remove).toHaveBeenCalled());
    expect(coupon.apply).not.toHaveBeenCalled();
  });

  it('hides the coupon card when the store turns coupons off', () => {
    const { container } = render(<CartSummary cart={baseCart} applyCouponEnabled={false} />);
    expect(container.querySelector('.rk2-coupon')).toBeNull();
  });

  it('checks out with salla.cart.submit() once the item forms are valid', async () => {
    const { container } = render(<CartSummary cart={baseCart} />);
    fireEvent.click(container.querySelector('#cart-submit')!);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('does not submit while a required item option is empty', async () => {
    const form = document.createElement('form');
    form.id = 'item-1';
    form.innerHTML = '<input required name="options[1]" />';
    document.body.appendChild(form);
    const { container } = render(<CartSummary cart={baseCart} />);
    fireEvent.click(container.querySelector('#cart-submit')!);
    expect(notifyError).toHaveBeenCalledWith('common.messages.required_fields');
    expect(submit).not.toHaveBeenCalled();
  });

  it('shows no reassurance strip unless the merchant wrote one, then only what they wrote', () => {
    const first = render(<CartSummary cart={baseCart} />);
    expect(first.container.querySelector('.rk2-trust')).toBeNull();
    first.unmount();
    themeSettings = { cart_trust_payment: 'دفع آمن', cart_trust_shipping: '  ' };
    const { container } = render(<CartSummary cart={baseCart} />);
    const items = container.querySelectorAll('.rk2-trust__item');
    expect(items).toHaveLength(1);
    expect(items[0].textContent).toBe('دفع آمن');
  });
});

const item = {
  id: 1,
  product_id: 2,
  product_name: 'عطر',
  product_image: '',
  url: '/p2',
  quantity: 1,
  price: 45,
  product_price: 45,
  original_price: 100,
  is_on_sale: true,
  has_discount: true,
  total: 45,
  is_available: true,
} as unknown as CartItemType;

describe('CartItem card (Rukn)', () => {
  it('computes the discount from the real prices, only for a real sale', () => {
    expect(itemDiscountPercent(item)).toBe(55);
    expect(itemDiscountPercent({ ...item, is_on_sale: false } as CartItemType)).toBeNull();
    expect(itemDiscountPercent({ ...item, original_price: 45 } as CartItemType)).toBeNull();
  });

  it("computes an offer's discount from the product's pre-offer price", () => {
    const offered = { ...item, is_on_sale: false, offer: { names: 'X' }, product_price: 216.2, price: 207.32 };
    expect(itemDiscountPercent(offered as unknown as CartItemType)).toBe(4);
    expect(itemDiscountPercent({ ...offered, offer: undefined } as unknown as CartItemType)).toBeNull();
  });

  it('shows the badge, the price and the struck old price for a sale', () => {
    const { container } = render(<CartItem item={item} />);
    expect(container.querySelector('.rk2-cartitem__badge bdi')?.textContent).toBe('55%');
    expect(container.querySelector('.item-price')?.textContent).toBe('SAR 45');
    expect(container.querySelector('.rk2-cartitem__was')?.textContent).toBe('SAR 100');
  });

  it('shows no badge or old price at full price, and no line total for one piece', () => {
    const full = { ...item, is_on_sale: false, has_discount: false, original_price: 45 } as CartItemType;
    const { container } = render(<CartItem item={full} />);
    expect(container.querySelector('.rk2-cartitem__badge')).toBeNull();
    expect(container.querySelector('.rk2-cartitem__was')).toBeNull();
    expect(container.querySelector('.rk2-cartitem__total')).toBeNull();
  });

  it('shows the line total for several pieces', () => {
    const { container } = render(<CartItem item={{ ...item, quantity: 3, total: 135 } as CartItemType} />);
    expect(container.querySelector('.rk2-cartitem__total')).toBeTruthy();
  });

  it('toggles the native wishlist for the product', () => {
    wishlist.toggle.mockClear();
    const { container } = render(<CartItem item={item} />);
    fireEvent.click(container.querySelector('.rk2-cartitem__wish')!);
    expect(wishlist.toggle).toHaveBeenCalledWith(2);
  });
});

describe('cartCountLabel', () => {
  const ar: Record<string, string> = {
    'blocks.rukn.cart_count.one': 'قطعة واحدة',
    'blocks.rukn.cart_count.two': 'قطعتان',
    'blocks.rukn.cart_count.few': ':count قطع',
    'blocks.rukn.cart_count.other': ':count قطعة',
  };
  const t = (key: string, fallback: string) => ar[key] ?? key ?? fallback;

  it('uses the Arabic plural forms', () => {
    expect(cartCountLabel(1, 'ar', t)).toBe('قطعة واحدة');
    expect(cartCountLabel(2, 'ar', t)).toBe('قطعتان');
    expect(cartCountLabel(6, 'ar', t)).toBe('6 قطع');
    expect(cartCountLabel(6, 'ar', t, (n) => '٠١٢٣٤٥٦٧٨٩'[n])).toBe('٦ قطع');
    expect(cartCountLabel(11, 'ar', t)).toBe('11 قطعة');
    expect(cartCountLabel(6, 'en', (k, f) => (k.endsWith('other') ? ':count items' : k))).toBe('6 items');
  });

  it('falls back to the other form when a form is missing', () => {
    expect(cartCountLabel(0, 'ar', t)).toBe('0 قطعة');
  });
});
