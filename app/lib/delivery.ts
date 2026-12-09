/**
 * Delivery location, as Salla's own "bullet delivery" feature provides it.
 * The theme builds no address system: the picker is Salla's
 * `<salla-bullet-delivery>` (saved addresses, a new address, the map, or a
 * pickup branch), mounted once by `ThemeLayout` when the store has it on.
 */

type StoreLike = {
  features?: unknown;
  settings?: { bullet_delivery?: unknown } | null;
  shipping?: { delivery_location?: unknown } | null;
} | null | undefined;

/**
 * Whether the store offers the delivery location picker: the platform feature
 * (`bullet-delivery-v2`) and the merchant's own switch (`bullet_delivery.enabled`),
 * the same two conditions `<salla-bullet-delivery>` itself checks.
 */
export function deliveryPickerEnabled(store: StoreLike): boolean {
  const features = Array.isArray(store?.features) ? (store?.features as unknown[]) : [];
  const cfg = store?.settings?.bullet_delivery;
  return (
    features.includes('bullet-delivery-v2') &&
    !!cfg &&
    typeof cfg === 'object' &&
    (cfg as { enabled?: unknown }).enabled === true
  );
}

/**
 * Salla's own header button for the picker (`bullet_delivery.header_access_point`):
 * when on, `<salla-bullet-delivery>` inserts it in the store header itself, so
 * the theme shows no entry of its own (one entry point, never two).
 */
export function sallaHeaderEntry(store: StoreLike): boolean {
  const cfg = store?.settings?.bullet_delivery;
  return !!cfg && typeof cfg === 'object' && (cfg as { header_access_point?: unknown }).header_access_point === true;
}

const name = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : v && typeof v === 'object' ? name((v as { name?: unknown }).name) : '';

/**
 * The shopper's chosen delivery place as Salla sends it with the page
 * (`store.shipping.delivery_location`), as short text: «الحي، المدينة», a
 * city, a branch, or Salla's own display text. Empty when there is none:
 * the bar then asks the shopper to choose, it never guesses.
 */
export function deliveryLocationText(v: unknown): string {
  if (!v) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v !== 'object') return '';
  const o = v as Record<string, unknown>;
  const display = name(o.display_text);
  if (display) return display.replace(/^[^:：]{1,24}[:：]\s*/, '');
  const district = name(o.district) || name(o.district_name);
  const city = name(o.city) || name(o.city_name);
  if (district && city) return `${district}، ${city}`;
  return city || name(o.branch_name) || name(o.branch) || name(o.formatted_address) || name(o.short_address) || name(o.name);
}

/** Ask Salla's picker to open (it listens for this SDK event). */
export function openDeliveryPicker(): void {
  const ev = (window as unknown as { salla?: { event?: { emit?: (n: string, d?: unknown) => void; dispatch?: (n: string, d?: unknown) => void } } }).salla?.event;
  const name = 'salla::bullet-delivery.modal.open.requested';
  if (typeof ev?.emit === 'function') ev.emit(name);
  else ev?.dispatch?.(name);
}
