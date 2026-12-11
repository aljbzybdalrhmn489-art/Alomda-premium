import { vi } from 'vitest';
import { SPLASH_BOOT_SCRIPT } from '../../app/lib/splash';

/**
 * A stand-in for the browser's image loader: "downloads" after `delay` ms
 * (`complete` and `naturalWidth` as a real image reports them). Returns the
 * images the script created.
 */
export function fakeImages(delay: number | 'error') {
  const made: FakeImage[] = [];
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    fetchPriority = '';
    complete = false;
    naturalWidth = 0;
    private url = '';
    constructor() {
      made.push(this);
    }
    get src() {
      return this.url;
    }
    set src(v: string) {
      this.url = v;
      setTimeout(
        () => {
          this.complete = true;
          if (delay === 'error') return this.onerror?.();
          this.naturalWidth = 941;
          this.onload?.();
        },
        delay === 'error' ? 10 : delay
      );
    }
  }
  vi.stubGlobal('Image', FakeImage);
  return made;
}

/** One painted frame, in the tests' fake time. */
export const FRAME = 16;
/**
 * The boot script waits two frames after the artwork is downloaded before its
 * clock starts (the artwork has then been painted).
 */
export const TO_LIVE = 2 * FRAME;

/** Runs the boot script as the browser would, from a `<script data-art>`; frames follow the fake timers. */
export function runBoot(art: string | null = '/a.png') {
  const el = document.createElement('script');
  if (art) el.setAttribute('data-art', art);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), FRAME));
  Object.defineProperty(document, 'currentScript', { configurable: true, get: () => el });
  try {
    new Function(SPLASH_BOOT_SCRIPT)();
  } finally {
    Object.defineProperty(document, 'currentScript', { configurable: true, get: () => null });
  }
}
