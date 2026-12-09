import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks/HookSlot';
import { useCoupon } from '@salla.sa/twilight-theme-engine/hooks/useCoupon';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useTheme } from '@salla.sa/twilight-theme-engine/hooks/useTheme';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { stripUnsafeHtml } from '@salla.sa/twilight-theme-engine/utils';
import { SallaLoyalty } from '@salla.sa/twilight-components-react/loyalty';
import { SallaGifting } from '@salla.sa/twilight-components-react/gifting';
import { SallaTieredOffer } from '@salla.sa/twilight-components-react/tiered-offer';
import type { Cart } from '@salla.sa/twilight-theme-engine/types';
import { CheckCircleIcon, CloseIcon, DiscountTagIcon, ShoppingBagIcon } from '../icons';
import { text } from '../home/rukn/fields';

interface CartSummaryProps {
  cart: Cart;
  applyCouponEnabled?: boolean;
  taxAmount?: number;
  loyalty?: Cart['loyalty'];
  gift?: Cart['gift'];
  loyaltyPoints?: number;
  /** Called after a coupon is applied or removed, so the page refetches the cart's totals. */
  onChanged?: () => void;
}

/** Real free-shipping progress from Salla (`cart.free_shipping_bar`), same texts as upstream. */
function FreeShippingBar({ bar }: { bar: NonNullable<Cart['free_shipping_bar']> }) {
  const { t } = useTranslation();
  const isFree = bar.has_free_shipping;
  const message = isFree
    ? t('pages.cart.has_free_shipping', 'You have free shipping!')
    : t('pages.cart.free_shipping_alert', 'Get free shipping when you add :amount more').replace(
        ':amount',
        String(bar.remaining)
      );
  return (
    <div className="rk2-cartcard rk2-freeship" id="free-shipping">
      <p
        className="rk2-freeship__text"
        id="free-shipping-msg"
        dangerouslySetInnerHTML={{ __html: stripUnsafeHtml(message) }}
      />
      {!isFree && (
        <div className="rk2-freeship__track" id="free-shipping-bar">
          <span className="rk2-freeship__fill" style={{ width: `${Math.min(100, bar.percent)}%` }} />
        </div>
      )}
    </div>
  );
}

/**
 * "Have a coupon?" — Salla's own coupon calls through the engine's `useCoupon`
 * (`salla.cart.addCoupon` / `deleteCoupon`). Shows checking / applied / error
 * states; the discount itself is the cart's, from Salla, in the summary below.
 */
function CouponCard({ initialCoupon, onChanged }: { initialCoupon?: string; onChanged?: () => void }) {
  const { t } = useTranslation();
  const { value, error, loading, apply, remove } = useCoupon();
  // After a remove `value` is null again: the cart's own coupon only counts until then.
  const [removed, setRemoved] = useState(false);
  const applied = value ?? (removed ? undefined : initialCoupon);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (applied) {
        if (await remove()) {
          setRemoved(true);
          onChanged?.();
        }
        return;
      }
      const code = String(new FormData(event.currentTarget).get('coupon') ?? '').trim();
      if (code && (await apply(code))) {
        setRemoved(false);
        onChanged?.();
      }
    },
    [applied, apply, remove, onChanged]
  );

  const status = loading ? 'checking' : applied ? 'applied' : error ? 'error' : 'idle';

  return (
    <form className={`rk2-cartcard rk2-coupon is-${status}`} onSubmit={onSubmit} noValidate>
      <label htmlFor="coupon-input" className="rk2-coupon__label">
        <DiscountTagIcon aria-hidden="true" />
        {t('pages.cart.have_coupon', 'Have a coupon?')}
      </label>
      <div className="rk2-coupon__field">
        <input
          id="coupon-input"
          name="coupon"
          type="text"
          className="rk2-coupon__input"
          placeholder={t('pages.cart.coupon_placeholder', 'Enter coupon code')}
          defaultValue={applied}
          key={applied ?? 'empty'}
          readOnly={!!applied}
          disabled={loading}
          autoComplete="off"
          aria-invalid={status === 'error'}
          aria-describedby="coupon-status"
        />
        <button
          type="submit"
          className={`rk2-coupon__btn${applied ? ' rk2-coupon__btn--remove' : ''}`}
          disabled={loading}
          aria-busy={loading}
          aria-label={applied ? t('blocks.rukn.coupon_remove', 'Remove coupon') : undefined}
        >
          {loading ? (
            <span className="rk2-spinner" aria-hidden="true" />
          ) : applied ? (
            <CloseIcon aria-hidden="true" />
          ) : (
            t('pages.cart.apply_coupon_btn', 'Apply')
          )}
        </button>
      </div>
      <p className="rk2-coupon__status" id="coupon-status" role="status" aria-live="polite">
        {status === 'checking' && t('blocks.rukn.coupon_checking', 'Checking the code…')}
        {status === 'applied' && (
          <>
            <CheckCircleIcon aria-hidden="true" />
            {t('blocks.rukn.coupon_applied', 'Code applied')}
          </>
        )}
        {status === 'error' && <span id="coupon-error">{error}</span>}
      </p>
    </form>
  );
}

/** One summary line. */
function Row({ id, label, children, tone }: { id?: string; label: ReactNode; children: ReactNode; tone?: 'discount' }) {
  return (
    <div id={id} className={`rk2-summary__row${tone ? ` rk2-summary__row--${tone}` : ''}`}>
      <span className="rk2-summary__label">{label}</span>
      <b className="rk2-summary__value">{children}</b>
    </div>
  );
}

type TrustSettings = { cart_trust_payment?: unknown; cart_trust_packaging?: unknown; cart_trust_shipping?: unknown };

/** The merchant's own reassurance lines (theme settings); nothing shows unless they wrote it. */
function TrustStrip() {
  const { settings } = useTheme() as { settings?: TrustSettings };
  const items = [
    { key: 'payment', label: text(settings?.cart_trust_payment), path: 'M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6l-7-3Zm-3 9 2 2 4-4' },
    { key: 'packaging', label: text(settings?.cart_trust_packaging), path: 'm4 7.5 8-4.5 8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5m0 9V12m8-4.5L12 12M8 5.3l8 4.5' },
    { key: 'shipping', label: text(settings?.cart_trust_shipping), path: 'M3 6h11v9H3zM14 9h4l3 3v3h-7M7 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z' },
  ].filter((i) => i.label);
  if (!items.length) return null;
  return (
    <ul className="rk2-trust">
      {items.map((i) => (
        <li key={i.key} className="rk2-trust__item">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d={i.path} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{i.label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Theme fork of the engine `CartSummary` (Rukn cart): the same Salla data and
 * calls — free-shipping bar, loyalty, gifting, `useCoupon`, the cart's own
 * totals (never recomputed here), the tiered offer, every hook slot, and
 * `salla.cart.submit()` after the item forms validate — laid out as the
 * reference: a coupon card, then the order summary with its total and the
 * checkout button, then the merchant's reassurance strip.
 * Upgrade notes: `FORKS.md`. Styling: `06-brand/rukn-cart.scss`.
 */
export function CartSummary({
  cart,
  applyCouponEnabled = true,
  taxAmount,
  loyalty,
  gift,
  loyaltyPoints,
  onChanged,
}: CartSummaryProps) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const [submitting, setSubmitting] = useState(false);

  const handleCartSubmit = useCallback(async () => {
    // Twig's cart.js: a submit with an empty required option fails and the SDK resets the cart.
    const forms = document.querySelectorAll<HTMLFormElement>('form[id^="item-"]');
    if (![...forms].every((form) => form.reportValidity())) {
      window.salla?.notify.error(window.salla.lang.get('common.messages.required_fields'));
      return;
    }
    setSubmitting(true);
    try {
      await window.salla?.cart.submit();
    } catch {
      // The SDK shows its own message.
    } finally {
      setSubmitting(false);
    }
  }, []);

  return (
    <aside className="rk2-cartside">
      <HookSlot name="cart:summary.start" />
      {cart.free_shipping_bar && <FreeShippingBar bar={cart.free_shipping_bar} />}

      {loyalty && loyaltyPoints && (
        <div className="rk2-cartcard">
          <SallaLoyalty
            customerPoints={loyaltyPoints}
            prizePoints={loyalty.prize.points}
            prizeTitle={loyalty.prize.title}
          />
        </div>
      )}

      {gift?.enabled && (
        <div id="cart-gifting" className="rk2-cartcard">
          <SallaGifting
            id="salla-gifting"
            widgetTitle={t('pages.cart.gift_widget_title', 'Send as a gift')}
            widgetSubtitle={gift.text}
            {...(gift.type ? { [gift.type + 'Products']: true } : {})}
            vertical
          />
        </div>
      )}

      {applyCouponEnabled && <CouponCard initialCoupon={cart.coupon ?? undefined} onChanged={onChanged} />}

      <section className="rk2-cartcard rk2-summary" aria-labelledby="rk2-summary-title">
        <h2 className="rk2-summary__title" id="rk2-summary-title">
          {t('pages.cart.summary', 'Order Summary')}
        </h2>

        <Row
          id="sub-total"
          label={
            taxAmount
              ? t('pages.cart.items_total_without_tax', 'Items total (excl. tax)')
              : t('pages.cart.items_total', 'Items total')
          }
        >
          {format(cart.sub_total)}
        </Row>

        {cart.options?.length > 0 && (
          <Row id="cart-options-total" label={t('pages.cart.order_options_total', 'Options total')}>
            {format(cart.options_total ?? undefined)}
          </Row>
        )}

        {cart.has_shipping && (
          <Row id="shipping-cost" label={t('pages.cart.shipping_cost', 'Shipping cost')}>
            {format(cart.real_shipping_cost)}
          </Row>
        )}

        {!!cart.total_discount && (
          <Row id="total-discount" label={t('pages.cart.discount', 'Discount')} tone="discount">
            <bdi>- {format(cart.total_discount)}</bdi>
          </Row>
        )}

        {!!taxAmount && (
          <Row id="tax-amount" label={t('pages.cart.VAT_tax_amount', 'VAT Tax Amount')}>
            {format(taxAmount)}
          </Row>
        )}

        <div className="rk2-summary__total">
          <span className="rk2-summary__total-label">
            {t('pages.cart.final_total', 'Total')}
            {!!taxAmount && (
              <small className="rk2-summary__tax-note">
                {t('blocks.rukn.cart_tax_included', 'VAT included')}
              </small>
            )}
          </span>
          <b className="rk2-summary__total-value" data-cart-total>
            {format(cart.total)}
          </b>
        </div>

        <div className="cart-submit-wrap">
          <HookSlot name="cart:submit.start" />
          <button
            type="button"
            id="cart-submit"
            className="rk2-checkout"
            onClick={handleCartSubmit}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? <span className="rk2-spinner" aria-hidden="true" /> : <ShoppingBagIcon aria-hidden="true" />}
            <span>{t('blocks.rukn.cart_checkout', 'Checkout now')}</span>
          </button>
          <HookSlot name="cart:submit.end" />
        </div>

        <HookSlot name="cart:summary.end" />
      </section>

      <TrustStrip />
      <SallaTieredOffer />
    </aside>
  );
}
