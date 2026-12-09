import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SallaConditionalOffer } from '@salla.sa/twilight-components-react/conditional-offer';
import { SallaOffer } from '@salla.sa/twilight-components-react/offer';
import { HookSlot, usePageConfig } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { Breadcrumb, Link } from '@salla.sa/twilight-theme-engine/common';
import { SeoCartWidget } from '@salla.sa/twilight-theme-engine/cart';
import { useTheme } from '@salla.sa/twilight-theme-engine/hooks/useTheme';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { CartSkeleton } from '@salla.sa/twilight-theme-engine/skeleton';
import { loyalty } from '@salla.sa/twilight-theme-engine/api/loyalty';
import { cart } from '@salla.sa/twilight-theme-engine/api/cart';
import type { CartPageProps } from '@salla.sa/twilight-theme-engine/routes/cart';
import type { Cart, CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import { useRuknChrome } from '../../hooks/useRuknChrome';
import { RuknOffers } from '../home/rukn/RuknOffers';
import { choice, flag } from '../home/rukn/fields';
import { ShoppingBagIcon } from '../icons';
import { CartHeader } from './CartHeader';
import { CartItem } from './CartItem';
import { CartSummary } from './CartSummary';

/** How long the "removed — undo" note stays up. */
const UNDO_MS = 6000;

/** The pieces in the cart (the header's count). Exported for tests. */
export const cartPieces = (cartData: Pick<Cart, 'items'> | undefined): number =>
  (cartData?.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

/**
 * A removed line can be put back with one `salla.cart.addItem` only when that
 * call recreates it exactly: a plain product, no options to choose again.
 * Exported for tests.
 */
export const canUndo = (item: CartItemType): boolean =>
  Number(item.product_id) > 0 &&
  !(item.options?.length) &&
  (item.type === undefined || item.type === 'product');

type CartPageSettings = { cart_suggestions_enabled?: unknown; cart_suggestions_source?: unknown };

/** "You may also like": real store products (merchant's choice of source), minus what is already in the cart. */
function CartSuggestions({ exclude }: { exclude: number[] }) {
  const { t } = useTranslation();
  const { settings } = useTheme() as { settings?: CartPageSettings };
  if (!flag(settings?.cart_suggestions_enabled, true)) return null;
  const source = ['best_sellers', 'latest', 'offers'].includes(choice(settings?.cart_suggestions_source))
    ? choice(settings?.cart_suggestions_source)
    : 'best_sellers';
  return (
    <div className="rk2-cartsuggest">
      <RuknOffers
        data={{ source, title: t('blocks.rukn.cart_suggestions', 'You may also like'), limit: 8 }}
        exclude={exclude}
      />
    </div>
  );
}

/** Whether a failed request was answered 404 (the engine's API client throws ky's `HTTPError`). */
function isNotFound(error: unknown): boolean {
  return (error as { response?: { status?: number } } | null)?.response?.status === 404;
}

/**
 * Theme fork of the engine `CartPage` — the Rukn royal cart.
 *
 * Same data flow as upstream (cart id + detail queries, refetch after every
 * row change and on `cart::updated`, analytics widget, offers, hook slots),
 * laid out as the reference: the Rukn cart header (when the Rukn look is on),
 * item cards, then the summary fork with the coupon, totals and checkout; a
 * short "removed — undo" note for plain products; a real empty state; and
 * real product suggestions under it all. An error state retries; a cart the
 * API no longer knows (404) is dropped from the SDK and shown empty.
 * Upgrade notes: `FORKS.md`. Styling: `06-brand/rukn-cart.scss`.
 */
function CartPageContent({ page }: CartPageProps) {
  const { store } = useTwilight();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // Tells the SDK this is the cart page on a direct load, so `<salla-product-options>`
  // pre-checks each item's selected option.
  usePageConfig(page);
  const { data: loyaltyPoints } = useQuery(loyalty.queries.points());
  const ruknHeader = useRuknChrome().header;

  const cartIdQuery = useQuery(cart.queries.currentId());
  const cartId = cartIdQuery.data;

  const cartQuery = useQuery({
    ...cart.queries.detail(cartId!),
    enabled: !!cartId,
  });
  const cartData = cartQuery.data;

  // Refetch after a row mutates its quantity / gets deleted — the SDK doesn't
  // push cart changes back into React, so item totals and the summary would
  // otherwise stay stale until a page reload.
  const refetchCart = useCallback(() => {
    if (cartId != null) {
      queryClient.invalidateQueries({ queryKey: cart.queries.detail(cartId).queryKey });
    }
  }, [cartId, queryClient]);

  // Belt-and-suspenders: also refetch on any SDK cart event that does fire.
  // Root on/off: onUpdated registers a wrapper that only offUpdated can remove.
  useEffect(() => {
    window.salla?.event?.on?.('cart::updated', refetchCart);
    return () => {
      window.salla?.event?.off?.('cart::updated', refetchCart);
    };
  }, [refetchCart]);

  // "Removed — undo" for a line `canUndo` can put back as it was.
  const [undo, setUndo] = useState<{ name: string; productId: number; quantity: number } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(undoTimer.current), []);
  const onDeleted = useCallback((item: CartItemType) => {
    clearTimeout(undoTimer.current);
    if (!canUndo(item)) return setUndo(null);
    setUndo({ name: item.product_name, productId: Number(item.product_id), quantity: Number(item.quantity) || 1 });
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
  }, []);
  const restore = async () => {
    if (!undo || restoring) return;
    clearTimeout(undoTimer.current);
    setRestoring(true);
    try {
      await window.salla?.cart.addItem({ id: undo.productId, quantity: undo.quantity });
      refetchCart();
      cartIdQuery.refetch();
    } catch {
      // The SDK shows its own message (e.g. now out of stock).
    } finally {
      setRestoring(false);
      setUndo(null);
    }
  };
  const undoNote = undo && (
    <div className="rk2-undo" role="status" aria-live="polite">
      <span className="rk2-undo__text">
        {t('blocks.rukn.cart_removed', ':name was removed').replace(':name', undo.name)}
      </span>
      <button type="button" className="rk2-undo__btn" onClick={restore} disabled={restoring} aria-busy={restoring}>
        {t('blocks.rukn.cart_undo', 'Undo')}
      </button>
    </div>
  );

  // The SDK's cart id names a cart the API no longer has (`cart/<id>` answered 404).
  const cartGone = isNotFound(cartQuery.error);

  // Drop that cart from the SDK (its stored id and cookies), so the next add to
  // cart starts a new one instead of failing against the old id.
  useEffect(() => {
    if (!cartGone) return;
    // `reset` is on the SDK's cart, but not in the engine's `SallaCart` type.
    (window.salla?.cart as { reset?: () => void } | undefined)?.reset?.();
  }, [cartGone]);

  // A failed request leaves its data undefined, so without this the skeleton
  // stayed up for good (e.g. `cart/<id>` answering an error).
  const failed = cartIdQuery.isError || (cartQuery.isError && !cartGone);
  // The SDK knew of no cart, or the API no longer has it.
  const noCart = (cartIdQuery.isSuccess && cartId == null) || cartGone;

  if (failed) {
    return (
      <div className="container">
        <Breadcrumb page={page} />
        <div className="no-content-placeholder">
          <i className="sicon-shopping-bag icon"></i>
          <p>{t('common.errors.error_occurred', 'Something went wrong')}</p>
          <button
            type="button"
            className="btn btn--outline-primary btn--rounded-full"
            onClick={() => {
              if (cartIdQuery.isError) cartIdQuery.refetch();
              else cartQuery.refetch();
            }}
          >
            {t('common.elements.try_again', 'Try again')}
          </button>
        </div>
      </div>
    );
  }

  if (!noCart && (cartId == null || cartData === undefined)) {
    // The wrapper keeps the footer below the fold on phones while the cart
    // loads (the skeleton is shorter than the drawn cart): `rukn-cart.scss`.
    return (
      <div className="rk2-cart-loading">
        <CartSkeleton />
      </div>
    );
  }

  // No cart: it was already turned into an order, shown empty like Twig.
  if (noCart || !cartData || cartData.items.length === 0) {
    return (
      <div className="rk2-cart rk2-cart--empty">
        {ruknHeader && <CartHeader count={0} />}
        <div className="container">
          {!ruknHeader && <Breadcrumb page={page} />}
          <div className="rk2-cartempty">
            <span className="rk2-cartempty__icon" aria-hidden="true">
              <ShoppingBagIcon />
            </span>
            <h2 className="rk2-cartempty__title">{t('pages.cart.empty_cart', 'Your cart is empty')}</h2>
            <p className="rk2-cartempty__text">
              {t('blocks.rukn.cart_empty_text', 'Browse the store and add what you love.')}
            </p>
            <Link to="/" className="rk2-checkout rk2-cartempty__btn">
              {t('blocks.rukn.cart_continue', 'Continue shopping')}
            </Link>
          </div>
        </div>
        <CartSuggestions exclude={[]} />
        {undoNote}
      </div>
    );
  }

  const inCart = cartData.items.map((item) => Number(item.product_id)).filter((id) => id > 0);

  return (
    <div className="rk2-cart">
      {/* Analytics — no visible UI, fires GTM checkout events */}
      <SeoCartWidget cart={cartData} />
      {ruknHeader ? (
        <CartHeader count={cartPieces(cartData)} />
      ) : (
        <h1 className="sr-only">{t('common.titles.cart', 'Cart')}</h1>
      )}

      <div className="container">
        {!ruknHeader && <Breadcrumb page={page} />}
        <SallaConditionalOffer />

        <HookSlot name="cart:start" />

        <div className="rk2-cart__layout">
          <div className="rk2-cart__items main-content">
            <HookSlot name="cart:items.start" context={{ cartItems: cartData.items }} />

            {cartData.items.map((item, index) => (
              <CartItem
                key={item.id}
                item={item}
                isFirst={index === 0}
                onMutated={refetchCart}
                onDeleted={onDeleted}
              />
            ))}

            {cartData.options?.length > 0 && (
              <div className="cart-options rk2-cartcard rk2-cartoptions">
                {cartData.options.map((option) => (
                  <form
                    key={option.id}
                    className="relative"
                    onChange={(e) => window.salla?.form.onChange('cart.updateItem', e)}
                    id={`item-${option.id}`}
                  >
                    <input type="hidden" name="id" value={option.id} />
                    <input type="hidden" name="quantity" value={option.quantity} />
                    {option.options && option.options.length > 0 && (
                      // Raw element, like CartItem: the wrapper sets `options` too late and it renders empty.
                      <salla-product-options
                        key={JSON.stringify(option.options)}
                        options={JSON.stringify(option.options)}
                        product-id={option.id}
                      />
                    )}
                  </form>
                ))}
              </div>
            )}

            <SallaOffer />
            <HookSlot name="cart:items.end" />
          </div>

          <CartSummary
            cart={cartData}
            applyCouponEnabled={store.settings?.cart?.apply_coupon_enabled}
            taxAmount={cartData.tax_amount}
            key={cartData.id}
            loyalty={cartData.loyalty}
            gift={cartData.gift}
            loyaltyPoints={loyaltyPoints ?? undefined}
            onChanged={refetchCart}
          />
        </div>

        <HookSlot name="cart:end" />
      </div>

      <CartSuggestions exclude={inCart} />
      {undoNote}
    </div>
  );
}

export function CartPage(props: CartPageProps) {
  return <CartPageContent {...props} />;
}
