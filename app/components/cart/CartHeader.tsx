import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { ArrowRightIcon, ShoppingBagIcon } from '../icons';

/**
 * "6 products" in the page language with its real plural form (Arabic has six:
 * zero, one, two, few, many, other). Each form is a theme translation
 * (`blocks.rukn.cart_count.<form>`, `:count` replaced); a missing form falls
 * back to `other`. The number is written by `digits` (the store's own
 * numerals, as its prices are). Exported for tests.
 */
export function cartCountLabel(
  count: number,
  locale: string | undefined,
  t: (key: string, fallback: string) => string,
  digits: (n: number) => string = String
): string {
  let form = 'other';
  try {
    form = new Intl.PluralRules(locale || 'ar').select(count);
  } catch {
    // An unknown locale code keeps `other`.
  }
  const other = t('blocks.rukn.cart_count.other', ':count products');
  const key = `blocks.rukn.cart_count.${form}`;
  const label = form === 'other' ? other : t(key, other);
  // A missing key comes back as the key itself.
  return (label === key ? other : label).replace(':count', digits(count));
}

/**
 * Rukn cart header: back, "Shopping cart" with the number of pieces in the
 * cart, and the cart mark. Shown in place of the mobile title bar when the
 * Rukn look is on (`MobilePageTitleBar` steps aside on the cart route); on
 * wide screens it is the page heading under the store header.
 * Styling: `06-brand/rukn-cart.scss` (`.rk2-carthead`).
 */
export function CartHeader({ count }: { count: number }) {
  const { t, locale } = useTranslation();
  // Same numerals as the prices: Arabic-Indic when the store turns them on.
  const { toArabic, useArabicNumerals } = useNumber();
  const digits = (n: number) => (useArabicNumerals ? toArabic(n) : String(n));
  return (
    <header className="rk2-carthead">
      <div className="container rk2-carthead__inner">
        <button
          type="button"
          className="rk2-carthead__back"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else window.location.assign('/');
          }}
          aria-label={t('blocks.header.back', 'Back')}
        >
          <ArrowRightIcon aria-hidden="true" />
        </button>
        <div className="rk2-carthead__copy">
          <h1 className="rk2-carthead__title">{t('common.titles.cart', 'Cart')}</h1>
          <p className="rk2-carthead__count">
            {cartCountLabel(count, locale, (key, fallback) => t(key, fallback), digits)}
          </p>
        </div>
        <span className="rk2-carthead__mark" aria-hidden="true">
          <ShoppingBagIcon />
          {count > 0 && <span className="rk2-carthead__badge">{digits(count)}</span>}
        </span>
      </div>
    </header>
  );
}
