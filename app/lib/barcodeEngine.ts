/**
 * The barcode reader used where the browser has none of its own (iOS Safari,
 * Firefox, Chrome and Edge on Windows / Linux): `barcode-detector`, the
 * standard `BarcodeDetector` API implemented on ZXing-C++ compiled to
 * WebAssembly (`zxing-wasm`). MIT licensed.
 *
 * Loaded only by `createDetector()` (lib/barcode.ts) through a dynamic
 * `import()`, after the shopper opens the scanner and only when the browser
 * lacks a native reader, so neither this code nor the `.wasm` file is part of
 * any page load.
 *
 * Everything runs in the browser: frames and photos are decoded locally and
 * never sent anywhere. The `.wasm` file is the theme's own asset, served with
 * the theme's other files, not the library's default CDN.
 */
import { BarcodeDetector, prepareZXingModule, ZXING_WASM_VERSION } from 'barcode-detector/ponyfill';
// The exact zxing-wasm version barcode-detector embeds (pinned in package.json; see the test).
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

export { BarcodeDetector, ZXING_WASM_VERSION };

let ready: Promise<boolean> | null = null;

/**
 * Fetch and compile the reader once. `false` when it cannot run here (no
 * WebAssembly, a blocked or failed download): the scanner then says scanning
 * is unavailable and keeps manual entry.
 */
export function prepareReader(): Promise<boolean> {
  ready ??= Promise.resolve()
    .then(() =>
      prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith('.wasm') ? readerWasmUrl : prefix + path,
        },
        fireImmediately: true,
      })
    )
    .then(
      () => true,
      () => {
        ready = null; // allow a later retry (e.g. the connection came back)
        return false;
      }
    );
  return ready;
}
