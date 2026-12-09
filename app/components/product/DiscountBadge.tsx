import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

type PricedProduct = Pick<Product, 'is_on_sale' | 'regular_price' | 'sale_price' | 'price'>;

const amount = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Whole-percent discount from the product's own Salla prices (the API never
 * sends `discount_percentage`): `regular_price` against the sale price (or
 * `price` when `sale_price` is missing), rounded down. `null` when the product is not on sale
 * or the numbers don't describe a real reduction. Exported for tests.
 */
export function discountPercent(product: Partial<PricedProduct>): number | null {
  if (!product.is_on_sale) return null;
  const regular = amount(product.regular_price);
  const sale = amount(product.sale_price ?? product.price);
  if (!(regular > 0) || !(sale > 0) || sale >= regular) return null;
  // Rounded down, so the badge never overstates the reduction (99.7% reads 99%, not 100%).
  const pct = Math.floor(((regular - sale) / regular) * 100 + 1e-9);
  return pct >= 1 ? pct : null;
}

/**
 * "-20%" ribbon over a product card's image corner, computed from real prices
 * ({@link discountPercent}); renders nothing for a full-price product. Placed by
 * the card's slide (`position: relative`). Styling: `06-brand/rukn.scss`.
 */
export function DiscountBadge({ product }: { product: Partial<PricedProduct> }) {
  const { t } = useTranslation();
  const pct = discountPercent(product);
  if (pct === null) return null;
  return (
    <span className="rk2-discount" aria-label={`${t('blocks.home.discount', 'Discount')} ${pct}%`}>
      <bdi dir="ltr">-{pct}%</bdi>
    </span>
  );
}
