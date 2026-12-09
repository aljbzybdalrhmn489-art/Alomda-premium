import { useCallback, useEffect, useRef, useState } from 'react';
import type { Money, CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useWishlist } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';
import { SallaCartItemOffers } from '@salla.sa/twilight-components-react/cart-item-offers';
import { Delete01Icon, MinusIcon, PlusIcon } from '../icons';
import { ProductOptionsPanel, type PanelOption } from '../common/ProductOptionsPanel';
import { discountPercent } from '../product/DiscountBadge';
import { WishlistHeartButton } from '../product/WishlistHeartButton';

interface CartItemProps {
  item: CartItemType;
  isFirst?: boolean;
  /** Called after a successful quantity change / delete so the page can refetch. */
  onMutated?: () => void;
  /** Called once the item is deleted (the page offers an undo for simple products). */
  onDeleted?: (item: CartItemType) => void;
}

/**
 * Theme fork of the engine `CartItem` — the Rukn cart card.
 *
 * Differences from upstream:
 *  - a card: photo (with the native wishlist heart) on one side; name, the real
 *    discount percentage, price and struck-out old price, offers, then the
 *    quantity stepper and a quiet delete button on the other;
 *  - the line total shows only where it differs from the price (quantity > 1,
 *    offer pricing) or the item is out of stock;
 *  - quantity, delete and options still go straight to `salla.cart` / the SDK
 *    form handler, as upstream.
 * Upgrade notes: `FORKS.md`. Styling: `06-brand/rukn-cart.scss`.
 */
function toNumber(value: number | Money | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  return value.amount;
}

function moneyCurrency(value: number | Money | undefined): string | undefined {
  if (typeof value !== 'object') return undefined;
  return value.currency;
}

/**
 * Plain-React quantity stepper — the `<salla-quantity-input>` web component
 * (deferred or Core) either stuck on its skeleton or never wired its buttons
 * here, so the pill (`.s-quantity-input-*`, styled in `quantity-stepper.scss`)
 * is rebuilt in React and the change is pushed straight to `salla.cart`.
 */
function CartQuantity({
  value,
  max,
  label,
  disabled = false,
  onChange,
}: {
  value: number;
  max?: number;
  label: string;
  /** Row is being removed — freeze the stepper and drop any pending commit. */
  disabled?: boolean;
  onChange: (quantity: number) => Promise<void>;
}) {
  const [qty, setQty] = useState(value);
  // What the box shows while it holds no quantity yet (cleared, or a lone 0) —
  // `null` once it does. Nothing is sent for it, and leaving the box restores `qty`.
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // follow a server-corrected quantity on refetch, but not while the user is
  // mid-edit (a stale refetch would otherwise snap the number back)
  useEffect(() => {
    if (!pending.current) setQty(value);
  }, [value]);

  // Never let a debounced commit fire after the row is gone (deleted mid-edit)
  // or once it's being deleted — it would `updateItem` a stale / removed id.
  useEffect(() => {
    if (disabled) {
      clearTimeout(timer.current);
      pending.current = false;
    }
  }, [disabled]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = useCallback(
    (next: number) => {
      const clamped = Math.max(1, max ? Math.min(next, max) : next);
      setQty(clamped);
      setDraft(null);
      pending.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        pending.current = false;
        // Revert to the server-confirmed `value`, not the locally-optimistic
        // chain — a failed update never changes it, and mid-burst edits (e.g.
        // 3 -> 4 before 2 -> 3 ever committed) would otherwise roll back to
        // an unconfirmed intermediate quantity instead of the real one.
        onChange(clamped).catch(() => setQty(value));
      }, 350);
    },
    [max, onChange, value]
  );

  return (
    <div className="s-quantity-input">
      <div className="s-quantity-input-container">
        <button
          type="button"
          className="s-quantity-input-increase-button s-quantity-input-button"
          aria-label={`${label} +`}
          disabled={disabled || (!!max && qty >= max)}
          onClick={() => commit(qty + 1)}
        >
          <PlusIcon aria-hidden="true" />
        </button>
        <input
          className="s-quantity-input-input"
          name="quantity"
          inputMode="numeric"
          aria-label={label}
          value={draft ?? qty}
          disabled={disabled}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            const n = parseInt(digits, 10);
            // Clearing the box to type a new number must not send 1 first (and turn
            // the next digit into "15"): wait until it holds a quantity.
            if (n >= 1) commit(n);
            else {
              // Drop a send queued by the previous keystroke (12 -> "1" -> "").
              clearTimeout(timer.current);
              pending.current = false;
              setQty(value);
              setDraft(digits);
            }
          }}
          onBlur={() => setDraft(null)}
        />
        <button
          type="button"
          className="s-quantity-input-decrease-button s-quantity-input-button"
          aria-label={`${label} -`}
          disabled={disabled || qty <= 1}
          onClick={() => commit(qty - 1)}
        >
          <MinusIcon aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Whole-percent discount of a cart line, from its own Salla prices (never invented). Exported for tests. */
export function itemDiscountPercent(item: CartItemType): number | null {
  // A sale: its regular price. An offer (Salla's special offers): the product's pre-offer price.
  const regular = item.is_on_sale ? item.original_price : item.offer ? item.product_price : undefined;
  if (regular === undefined) return null;
  return discountPercent({
    is_on_sale: true,
    regular_price: toNumber(regular),
    sale_price: toNumber(item.price),
  } as never);
}

/**
 * "Save 55%": the label is the theme's (`blocks.rukn.cart_discount_pct`, `:pct`
 * replaced), the number in the store's numerals and kept left-to-right so the
 * sign stays after it in Arabic.
 */
function DiscountPill({ pct }: { pct: number }) {
  const { t } = useTranslation();
  const { toArabic, useArabicNumerals } = useNumber();
  const [before, after = ''] = t('blocks.rukn.cart_discount_pct', 'Save :pct').split(':pct');
  return (
    <span className="rk2-cartitem__badge">
      {before}
      <bdi dir="ltr">{useArabicNumerals ? toArabic(pct) : pct}%</bdi>
      {after}
    </span>
  );
}

/** Name, discount badge, prices, weight and offers — the card's text block. */
function CartItemInfo({ item }: { item: CartItemType }) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const pct = itemDiscountPercent(item);
  // One struck-out price: the sale's regular price, else the pre-offer price.
  const was = item.is_on_sale ? item.original_price : item.offer ? item.product_price : undefined;

  return (
    <>
      <div className="rk2-cartitem__top">
        <h3 className="rk2-cartitem__name">
          <Link to={item.url}>{item.product_name}</Link>
        </h3>
        {pct !== null && <DiscountPill pct={pct} />}
      </div>

      {item.weight_label && (
        <p className="rk2-cartitem__meta">
          {t('pages.products.weight')}: <span>{item.weight_label}</span>
        </p>
      )}

      <div className="rk2-cartitem__prices">
        <span className={`rk2-cartitem__price item-price${item.has_discount ? ' is-sale' : ''}`}>
          {format(toNumber(item.price), { currency: moneyCurrency(item.price) })}
        </span>
        {was !== undefined && toNumber(was) !== toNumber(item.price) && (
          <s className={`rk2-cartitem__was ${item.is_on_sale ? 'item-original-price' : 'item-regular-price'}`}>
            {format(toNumber(was), { currency: moneyCurrency(was) })}
          </s>
        )}
      </div>

      {item.offer && !item.detailed_offers?.length && (
        <span className="rk2-cartitem__offer old-offers">
          <i className="sicon-discount-calculator offer-icon" aria-hidden="true"></i>
          <span className="offer-name">{item.offer.names}</span>
        </span>
      )}

      {item.detailed_offers && item.detailed_offers.length > 0 && (
        <SallaCartItemOffers
          quantity={item.quantity}
          itemId={String(item.id) as never}
          productPrice={toNumber(item.product_price) ?? 0}
          offers={JSON.stringify(item.detailed_offers)}
        />
      )}
    </>
  );
}

/** Donating rows have no control; hidden-quantity rows show a static number;
 * everything else gets the stepper. */
function CartItemQuantity({
  item,
  disabled,
  onChange,
}: {
  item: CartItemType;
  disabled: boolean;
  onChange: (quantity: number) => Promise<void>;
}) {
  const { t } = useTranslation();

  if (item.type === 'donating') return <span></span>;

  if (item.is_hidden_quantity) {
    return (
      <>
        <input
          type="hidden"
          value={item.quantity}
          name="quantity"
          aria-label={t('pages.products.quantity', 'Quantity')}
        />
        <span className="w-10 text-center">{item.quantity}</span>
      </>
    );
  }

  return (
    <CartQuantity
      value={item.quantity}
      max={item.max_quantity ?? undefined}
      label={t('pages.products.quantity', 'Quantity')}
      disabled={disabled}
      onChange={onChange}
    />
  );
}

/** Out of stock beats any price; offers use their own special total. */
function cartItemTotalLabel(
  item: CartItemType,
  format: ReturnType<typeof useMoney>['format'],
  t: ReturnType<typeof useTranslation>['t']
) {
  if (!item.is_available) return t('pages.products.out_of_stock', 'Out of Stock');
  return item.detailed_offers?.length
    ? format(toNumber(item.total_special_price), {
        currency: moneyCurrency(item.total_special_price),
      })
    : format(toNumber(item.total), { currency: moneyCurrency(item.total) });
}

/** The native wishlist heart on the photo (the engine's `useWishlist`, same as product cards). */
function CartItemWishlist({ productId }: { productId: number }) {
  const { t } = useTranslation();
  const wishlist = useWishlist();
  const added = wishlist.has(productId);
  return (
    <WishlistHeartButton
      productId={productId}
      ariaLabel={t('pages.wishlist.toggle', 'Add or remove to wishlist')}
      pressed={added}
      className={`rk2-cartitem__wish${added ? ' is-added' : ''}`}
      onClick={() => wishlist.toggle(productId)}
    />
  );
}

export function CartItem({ item, isFirst = false, onMutated, onDeleted }: CartItemProps) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const [deleting, setDeleting] = useState(false);
  // Set once the item is deleted with no `onMutated` to refetch the cart.
  const [removed, setRemoved] = useState(false);
  // Belt-and-suspenders against `CartQuantity`'s debounced commit: it cancels
  // its pending timer once `disabled` propagates, but that's a render away —
  // a delete within the 350ms debounce window could otherwise still fire a
  // stale `updateItem` for an id that's already gone. Set synchronously in
  // `handleDelete`, before the delete request even starts.
  const deletingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const changeQuantity = useCallback(
    async (quantity: number) => {
      if (deletingRef.current) return;
      const form = formRef.current;
      // Like Twig, post the whole item form: the API rejects a quantity without the item's options.
      if (form && !form.reportValidity()) throw new Error('Required options are missing');
      const payload = form ? new FormData(form) : undefined;
      payload?.set('quantity', String(quantity));
      // Refetch only on success — on rejection the caller reverts the
      // optimistic quantity locally instead (server state didn't change).
      await window.salla?.cart.updateItem(payload ?? { id: item.id, quantity });
      onMutated?.();
    },
    [item.id, onMutated]
  );

  // Only the item's product-options run through the SDK form handler; the
  // quantity stepper posts to `salla.cart` itself (above).
  const handleChange = (e: React.ChangeEvent<HTMLFormElement>) => {
    if (!(e.target as HTMLElement)?.closest?.('salla-product-options')) return;
    window.salla?.form.onChange('cart.updateItem', e);
    window.setTimeout(() => onMutated?.(), 800);
  };

  const handleDelete = async () => {
    if (deleting) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await window.salla?.cart.deleteItem(item.id);
      onDeleted?.(item);
      // Prefer a refetch (also refreshes the summary); fall back to dropping the row.
      if (onMutated) onMutated();
      else setRemoved(true);
    } catch {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  if (removed) return null;

  const isFreeProduct = toNumber(item.price) === 0 && item.has_discount;
  const productId = Number(item.product_id);
  // The line total only where it says something the price does not.
  const showTotal =
    !item.is_available || item.quantity > 1 || toNumber(item.total) !== toNumber(item.price);

  return (
    <form ref={formRef} onChange={handleChange} id={`item-${item.id}`} className="rk2-cartform">
      <article
        className={`cart-item rk2-cartitem${deleting ? ' is-deleting' : ''}${item.is_available ? '' : ' is-unavailable'}`}
      >
        <input type="hidden" name="id" value={item.id} />

        <div className="rk2-cartitem__media">
          <Link to={item.url} className="rk2-cartitem__img">
            <Image
              src={item.product_image}
              alt={item.product_name}
              className="h-full w-full object-cover"
              aspectRatio="1/1"
              priority={isFirst}
            />
            {isFreeProduct && (
              <span className="rk2-cartitem__free">{t('pages.loyalty_program.free_product', 'Free')}</span>
            )}
          </Link>
          {productId > 0 && <CartItemWishlist productId={productId} />}
        </div>

        <div className="rk2-cartitem__body">
          <CartItemInfo item={item} />

          <div className="rk2-cartitem__controls cart-item__controls">
            <CartItemQuantity item={item} disabled={deleting} onChange={changeQuantity} />
            <button
              type="button"
              className="rk2-cartitem__delete cart-item__delete"
              aria-label={t('common.elements.remove', 'Remove from the cart')}
              aria-busy={deleting}
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? (
                <span className="rk2-spinner" aria-hidden="true" />
              ) : (
                <Delete01Icon aria-hidden="true" />
              )}
            </button>
          </div>

          {showTotal && (
            <p className={`rk2-cartitem__total${item.is_available ? '' : ' is-out'}`}>
              {item.is_available && <span>{t('blocks.cart.item_total', 'Total')}: </span>}
              <span className="item-total">{cartItemTotalLabel(item, format, t)}</span>
            </p>
          )}
        </div>
      </article>

      {item.options && item.options.length > 0 && (
        // The cart API sends the full option objects `<salla-product-options>` renders.
        <div className="rk2-cartitem__options">
          <ProductOptionsPanel options={item.options as unknown as PanelOption[]}>
            {/* Raw element, not the React wrapper: the wrapper assigns `options` after the
                element's constructor has run, so it falls back to fetching the product's
                default options (nothing selected) instead of showing the cart item's
                selection. As an attribute it is set before connect. The element also
                parses `options` once, so key on the data to remount when it changes. */}
            <salla-product-options
              key={JSON.stringify(item.options)}
              options={JSON.stringify(item.options)}
              product-id={item.product_id}
            />
          </ProductOptionsPanel>
        </div>
      )}
    </form>
  );
}
