/**
 * "Ends soon" discounts, from Salla's own data only: a product qualifies when
 * it is on sale (`is_on_sale`) and its discount has a real end date
 * (`discount_ends`) that is still ahead and within the merchant's window.
 * Nothing here invents a deadline: no end date, no countdown.
 */

/** Salla stores are on Saudi time; a bare `YYYY-MM-DD HH:mm(:ss)` is read in it. */
const KSA_OFFSET = '+03:00';
const BARE = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?$/;

/**
 * `discount_ends` as a time in ms, or `null` when missing or unreadable.
 * A date without a time means the end of that day (like `salla-count-down`).
 */
export function parseDiscountEnd(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const raw = value.trim();
  const bare = BARE.exec(raw);
  const iso = bare
    ? `${bare[1]}T${bare[2] ?? '23:59'}:${bare[3] ?? (bare[2] ? '00' : '59')}${KSA_OFFSET}`
    : raw;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/** A time as `YYYY-MM-DD HH:mm:ss` in Saudi time: the format `salla-count-down` reads as KSA. */
export function toCountDownDate(ms: number): string {
  const ksa = new Date(ms + 3 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${ksa.getUTCFullYear()}-${pad(ksa.getUTCMonth() + 1)}-${pad(ksa.getUTCDate())} ` +
    `${pad(ksa.getUTCHours())}:${pad(ksa.getUTCMinutes())}:${pad(ksa.getUTCSeconds())}`
  );
}

interface FlashCandidate {
  is_on_sale?: boolean;
  discount_ends?: string | null;
}

/**
 * The products whose discount ends within `windowDays` from `now`, soonest
 * first, each with its end time.
 */
export function endingSoon<T extends FlashCandidate>(
  products: readonly T[],
  windowDays: number,
  now: number = Date.now()
): Array<{ product: T; endsAt: number }> {
  const horizon = now + Math.max(1, windowDays) * 86_400_000;
  return products
    .flatMap((product) => {
      if (!product.is_on_sale) return [];
      const endsAt = parseDiscountEnd(product.discount_ends);
      return endsAt !== null && endsAt > now && endsAt <= horizon ? [{ product, endsAt }] : [];
    })
    .sort((a, b) => a.endsAt - b.endsAt);
}
