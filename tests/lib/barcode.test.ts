import { describe, it, expect, vi } from 'vitest';
import { cameraError, cleanCode, createDetector, findProductByCode, productHasCode, sameCode } from '../../app/lib/barcode';
import { readFileSync } from 'node:fs';
import { ZXING_WASM_VERSION } from 'barcode-detector/ponyfill';

const gone = () => Object.assign(new Error('gone'), { response: { status: 410 } });

describe('barcode codes', () => {
  it('cleans invisible marks and spaces', () => {
    expect(cleanCode('‏ 628100 ')).toBe('628100');
  });
  it('compares codes ignoring case, spaces and leading zeros of numbers', () => {
    expect(sameCode('abc-1', 'ABC-1')).toBe(true);
    expect(sameCode('012345678905', '0012345678905')).toBe(true);
    expect(sameCode('0A1', 'A1')).toBe(false);
    expect(sameCode('', '')).toBe(false);
  });
  it('matches any of sku, barcode, gtin, mpn', () => {
    expect(productHasCode({ id: 1, gtin: '6281007012348' }, '6281007012348')).toBe(true);
    expect(productHasCode({ id: 1, sku: 'X', barcode: null }, '6281007012348')).toBe(false);
  });
  it('maps camera errors', () => {
    expect(cameraError({ name: 'NotAllowedError' })).toBe('denied');
    expect(cameraError({ name: 'NotFoundError' })).toBe('no-camera');
    expect(cameraError({ name: 'NotReadableError' })).toBe('busy');
    expect(cameraError({ name: 'Weird' })).toBe('failed');
  });
});

describe('findProductByCode', () => {
  const product = { id: 7, name: 'P', url: '/p7', sku: 'RK-1', barcode: '6281007012348' };
  it('finds by SKU first', async () => {
    const api = { findBySku: vi.fn().mockResolvedValue(product), search: vi.fn() };
    expect(await findProductByCode('RK-1', api)).toEqual({ status: 'found', product, via: 'sku' });
    expect(api.search).not.toHaveBeenCalled();
  });
  it('falls back to search, exact code only', async () => {
    const api = { findBySku: vi.fn().mockRejectedValue(gone()), search: vi.fn().mockResolvedValue([{ id: 1, url: '/p1', sku: 'other' }, product]) };
    expect(await findProductByCode('6281007012348', api)).toMatchObject({ status: 'found', via: 'search', product: { id: 7 } });
  });
  it('does not count a search result without the code', async () => {
    const api = { findBySku: vi.fn().mockRejectedValue(gone()), search: vi.fn().mockResolvedValue([{ id: 1, url: '/p1', name: '6281007012348 look-alike' }]) };
    expect(await findProductByCode('6281007012348', api)).toEqual({ status: 'not-found' });
  });
  it('is not-found when one call failed and the other found nothing', async () => {
    const api = { findBySku: vi.fn().mockRejectedValue(new Error('500')), search: vi.fn().mockResolvedValue([]) };
    expect(await findProductByCode('X', api)).toEqual({ status: 'not-found' });
  });
  it('is error when both calls failed', async () => {
    const api = { findBySku: vi.fn().mockRejectedValue(new Error('net')), search: vi.fn().mockRejectedValue(new Error('net')) };
    expect(await findProductByCode('X', api)).toEqual({ status: 'error' });
  });
  it('ignores an empty code', async () => {
    const api = { findBySku: vi.fn(), search: vi.fn() };
    expect(await findProductByCode('  ', api)).toEqual({ status: 'not-found' });
    expect(api.findBySku).not.toHaveBeenCalled();
  });
});

describe('createDetector', () => {
  const w = window as unknown as Record<string, unknown>;
  const ctor = (formats: string[]) =>
    class {
      static getSupportedFormats = async () => formats;
      formats: string[];
      constructor(o: { formats: string[] }) {
        this.formats = o.formats;
      }
      detect = async () => [];
    };
  const engine = (ok: boolean) => vi.fn(async () => ({ BarcodeDetector: ctor(['ean_13', 'qr_code']), prepareReader: async () => ok }));

  it("uses the browser's own reader when it reads the retail formats, without loading the library", async () => {
    w.BarcodeDetector = ctor(['ean_13', 'qr_code']);
    const load = engine(true);
    expect((await createDetector(load))?.engine).toBe('native');
    expect(load).not.toHaveBeenCalled();
    delete w.BarcodeDetector;
  });
  it('loads the library when there is no native reader', async () => {
    const load = engine(true);
    const r = await createDetector(load);
    expect(r?.engine).toBe('zxing');
    expect(load).toHaveBeenCalledOnce();
  });
  it('loads the library when the native reader lacks the formats', async () => {
    w.BarcodeDetector = ctor(['aztec']);
    expect((await createDetector(engine(true)))?.engine).toBe('zxing');
    delete w.BarcodeDetector;
  });
  it('is null when the reader cannot start (download or WebAssembly failed)', async () => {
    expect(await createDetector(engine(false))).toBeNull();
    expect(await createDetector(vi.fn().mockRejectedValue(new Error('chunk')))).toBeNull();
  });
  it('serves the wasm that matches the reader barcode-detector embeds', () => {
    const pkg = JSON.parse(readFileSync('node_modules/zxing-wasm/package.json', 'utf8')) as { version: string };
    expect(pkg.version).toBe(ZXING_WASM_VERSION);
  });
});
