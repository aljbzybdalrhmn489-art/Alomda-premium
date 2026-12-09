/**
 * Barcode scanning helpers: what the browser can do, and how a scanned code
 * becomes a store product. Nothing here holds a product or a code of its own.
 *
 * A Salla product may carry `sku`, `barcode`, `gtin` and `mpn` (any of them
 * may be empty: many stores fill none). A code is looked up in two real Salla
 * calls, and only an exact match counts as found:
 * 1. `product.findBySku(code)`: Salla's `products/sku/{sku}` (410 when no product has it);
 * 2. `product.list({ source: 'search', keyword: code })`: the store search,
 *    then only a result whose own code equals the scanned one. A product that
 *    merely appears in the search results is not a match.
 */

/** The code fields of a Salla product a scan is compared with. */
export interface CodedProduct {
  id: number | string;
  name?: string;
  url?: string;
  sku?: string | null;
  barcode?: string | null;
  gtin?: string | null;
  mpn?: string | null;
}

export interface LookupApi<P extends CodedProduct> {
  findBySku: (sku: string) => Promise<P | null | undefined>;
  search: (keyword: string) => Promise<P[]>;
}

/** The formats asked of the detector when the browser supports them (retail barcodes and QR). */
export const WANTED_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'itf',
  'codabar',
  'qr_code',
  'data_matrix',
] as const;

/** A scanned or typed code, trimmed of spaces and invisible characters. */
export const cleanCode = (raw: unknown): string =>
  String(raw ?? '')
    .replace(/[​-‏‪-‮⁦-⁩]/g, '')
    .trim();

/**
 * Whether two codes are the same code: equal ignoring case and spaces; for
 * digit-only codes also ignoring leading zeros, so a UPC-A (12 digits) matches
 * the same product's EAN-13 (the UPC with a leading 0).
 */
export function sameCode(a: unknown, b: unknown): boolean {
  const x = cleanCode(a).replace(/\s+/g, '').toLowerCase();
  const y = cleanCode(b).replace(/\s+/g, '').toLowerCase();
  if (!x || !y) return false;
  if (x === y) return true;
  if (/^\d+$/.test(x) && /^\d+$/.test(y)) return x.replace(/^0+/, '') === y.replace(/^0+/, '');
  return false;
}

/** Whether the product's own SKU, barcode, GTIN or MPN is this code. */
export const productHasCode = (p: CodedProduct, code: string): boolean =>
  [p.sku, p.barcode, p.gtin, p.mpn].some((v) => sameCode(v, code));

export type LookupResult<P> =
  | { status: 'found'; product: P; via: 'sku' | 'search' }
  | { status: 'not-found' }
  | { status: 'error' };

/**
 * The store product whose code is `raw`, read from Salla. `error` only when
 * every call failed (offline, server error), so the shopper can try again;
 * a code no product has is `not-found`.
 */
export async function findProductByCode<P extends CodedProduct>(
  raw: string,
  api: LookupApi<P>
): Promise<LookupResult<P>> {
  const code = cleanCode(raw);
  if (!code) return { status: 'not-found' };
  let failures = 0;

  try {
    const bySku = await api.findBySku(code);
    if (bySku && bySku.url) return { status: 'found', product: bySku, via: 'sku' };
  } catch (e) {
    // 410 / 404: no product has this SKU. Anything else counts as a failed call.
    const status = (e as { response?: { status?: number }; status?: number })?.response?.status ??
      (e as { status?: number })?.status;
    if (status !== 410 && status !== 404) failures++;
  }

  try {
    const results = await api.search(code);
    const match = results.find((p) => p.url && productHasCode(p, code));
    if (match) return { status: 'found', product: match, via: 'search' };
  } catch {
    failures++;
  }

  return failures === 2 ? { status: 'error' } : { status: 'not-found' };
}

/** Minimal typing of the Barcode Detection API (native or `barcode-detector`'s). */
export interface DetectedBarcode {
  rawValue: string;
  format: string;
}
export interface BarcodeDetectorLike {
  detect(source: CanvasImageSource | ImageBitmap | Blob | ImageData): Promise<DetectedBarcode[]>;
}
export interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

const nativeDetectorClass = (): BarcodeDetectorCtor | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;

/** Whether this browser can open a camera at all (secure page, `getUserMedia`). */
export const canUseCamera = (): boolean =>
  typeof navigator !== 'undefined' &&
  typeof navigator.mediaDevices?.getUserMedia === 'function' &&
  (typeof window === 'undefined' || window.isSecureContext !== false);

/** The fallback reader module (lib/barcodeEngine.ts), as `createDetector` loads it. */
export interface FallbackEngine {
  BarcodeDetector: BarcodeDetectorCtor;
  prepareReader: () => Promise<boolean>;
}

/** Loads the fallback reader on demand: its own chunk, never part of a page load. */
const loadFallback = (): Promise<FallbackEngine> =>
  import('./barcodeEngine') as unknown as Promise<FallbackEngine>;

export type DetectorEngine = 'native' | 'zxing';

/** A detector for the wanted formats `Ctor` supports, or `null` (none of them, or it throws). */
async function detectorFrom(Ctor: BarcodeDetectorCtor): Promise<BarcodeDetectorLike | null> {
  try {
    const supported = (await Ctor.getSupportedFormats?.()) ?? [...WANTED_FORMATS];
    const formats = WANTED_FORMATS.filter((f) => supported.includes(f));
    if (!formats.length) return null;
    return new Ctor({ formats: [...formats] });
  } catch {
    return null;
  }
}

/**
 * A barcode detector for this browser, decoding locally:
 * 1. the browser's own Barcode Detection API when it reads the retail formats
 *    (Chrome on Android, macOS, ChromeOS): nothing is downloaded;
 * 2. otherwise `barcode-detector` (ZXing in WebAssembly), loaded now, the
 *    first time the scanner needs it (iOS Safari, Firefox, Windows, Linux).
 * `null` when neither can run (no WebAssembly, the reader failed to load).
 */
export async function createDetector(
  load: () => Promise<FallbackEngine> = loadFallback
): Promise<{ detector: BarcodeDetectorLike; engine: DetectorEngine } | null> {
  const Native = nativeDetectorClass();
  if (typeof Native === 'function') {
    const detector = await detectorFrom(Native);
    if (detector) return { detector, engine: 'native' };
  }
  if (typeof WebAssembly !== 'object') return null;
  try {
    const engine = await load();
    if (!(await engine.prepareReader())) return null;
    const detector = await detectorFrom(engine.BarcodeDetector);
    return detector ? { detector, engine: 'zxing' } : null;
  } catch {
    return null;
  }
}

/** Why the camera could not start, from a `getUserMedia` error. */
export function cameraError(e: unknown): 'denied' | 'no-camera' | 'busy' | 'unsupported' | 'failed' {
  const name = (e as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'no-camera';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  if (name === 'TypeError' || name === 'NotSupportedError') return 'unsupported';
  return 'failed';
}
