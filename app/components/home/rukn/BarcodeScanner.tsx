import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { product as productApi } from '@salla.sa/twilight-theme-engine/api/product';
import { useDocumentClass } from '@salla.sa/twilight-theme-engine/hooks/useDocumentClass';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useNavigate } from '@salla.sa/twilight-theme-engine/providers';
import {
  cameraError,
  canUseCamera,
  cleanCode,
  createDetector,
  findProductByCode,
  type BarcodeDetectorLike,
  type CodedProduct,
} from '../../../lib/barcode';

type Phase =
  | 'checking'
  | 'intro'
  | 'starting'
  | 'scanning'
  | 'denied'
  | 'no-camera'
  | 'busy'
  | 'unsupported'
  | 'failed'
  | 'looking'
  | 'found'
  | 'not-found'
  | 'error'
  | 'no-code-in-image'
  | 'paused';

/**
 * Codes already looked up in this page visit with no product found: seeing
 * the same code again while scanning does not query Salla again (the shopper
 * is told, and can ask to check it again). Typed codes are always looked up.
 */
const checkedCodes = new Set<string>();

/** How often a video frame is read while scanning (ms). */
const SCAN_EVERY_MS = 220;

/** Salla's lookup calls, as `findProductByCode` takes them. */
const salla = {
  findBySku: (sku: string) => productApi.findBySku(sku) as Promise<CodedProduct>,
  search: async (keyword: string) =>
    ((await productApi.list({ source: 'search', keyword, perPage: 30 })).items ?? []) as CodedProduct[],
};

/** The path of a store URL, so an absolute product link navigates inside the app. */
function inAppPath(url: string): string {
  try {
    const u = new URL(url, window.location.href);
    return u.origin === window.location.origin ? u.pathname + u.search : url;
  } catch {
    return url;
  }
}

function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ICONS = {
  close: 'M6 6l12 12M18 6 6 18',
  camera: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8ZM12 15.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  torch: 'M13 3 6 13h5l-1 8 7-10h-5l1-8Z',
  flip: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  image: 'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11ZM4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 18M15.5 9.5h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-3.5-3.5',
};

/**
 * The barcode scanner (opened from the home search bar). Real camera, real
 * catalogue:
 * - the camera is asked for only when the shopper taps "Allow" (or at once
 *   when the browser already has the permission), never on page load;
 * - frames are decoded in the browser, never uploaded: by its own Barcode
 *   Detection API where it has one (Chrome on Android, macOS), otherwise by
 *   `barcode-detector` (ZXing in WebAssembly, lib/barcodeEngine.ts), which
 *   loads only now, the first time the scanner opens on such a browser;
 * - "from a photo" uses the same reader; typing the code is always offered;
 * - a code seen again after "no product" is not looked up again unasked;
 * - a code is looked up in Salla (`findProductByCode`): the product page opens
 *   only on an exact SKU / barcode / GTIN / MPN match, otherwise the shopper
 *   is told and offered the store search.
 * Denied permission, no camera, a camera in use and lookup failures each get
 * their own message. The camera is released on close, on a read code, when
 * the tab is hidden (resumable) and when the page is left. Styling: `06-brand/rukn-shop.scss` (`.rk2-scan`).
 */
export default function BarcodeScanner({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('checking');
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<CodedProduct | null>(null);
  const [torch, setTorch] = useState<{ available: boolean; on: boolean }>({ available: false, on: false });
  const [cameras, setCameras] = useState(0);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [canDetect, setCanDetect] = useState(false);
  /** A code just seen again that was already checked (no product), shown over the camera. */
  const [repeat, setRepeat] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<BarcodeDetectorLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const goRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const aliveRef = useRef(true);
  /** Bumped by every camera start and stop: a start that is no longer the latest releases its stream. */
  const runRef = useRef(0);
  const titleId = useId();
  const inputId = useId();
  useDocumentClass({ body: { class: 'rk2-scan-open' } });

  const stopCamera = useCallback(() => {
    runRef.current++;
    clearTimeout(timerRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setTorch({ available: false, on: false });
    setRepeat('');
  }, []);

  const lookup = useCallback(
    async (raw: string) => {
      const value = cleanCode(raw);
      if (!value) return;
      stopCamera();
      setCode(value);
      setPhase('looking');
      const result = await findProductByCode(value, salla);
      if (!aliveRef.current) return;
      if (result.status === 'not-found') checkedCodes.add(value);
      else if (result.status === 'found') checkedCodes.delete(value);
      if (result.status === 'found') {
        setFound(result.product);
        setPhase('found');
        goRef.current = setTimeout(() => {
          if (!aliveRef.current || !result.product.url) return;
          onClose();
          navigate(inAppPath(result.product.url));
        }, 700);
      } else {
        setPhase(result.status === 'error' ? 'error' : 'not-found');
      }
    },
    [navigate, onClose, stopCamera]
  );

  const scanLoop = useCallback(() => {
    const video = videoRef.current;
    const detector = detectorRef.current;
    if (!video || !detector || !streamRef.current) return;
    const next = () => {
      timerRef.current = setTimeout(scanLoop, SCAN_EVERY_MS);
    };
    if (document.hidden || video.readyState < 2) return next();
    detector
      .detect(video)
      .then((codes) => {
        const hit = codes.find((c) => cleanCode(c.rawValue));
        if (!hit || !aliveRef.current) return next();
        const value = cleanCode(hit.rawValue);
        if (checkedCodes.has(value)) {
          // Already checked in this visit, no product: say so, keep scanning.
          setRepeat(value);
          return next();
        }
        navigator.vibrate?.(40);
        void lookup(value);
      })
      .catch(next);
  }, [lookup]);

  const startCamera = useCallback(
    async (side: 'environment' | 'user' = facing) => {
      stopCamera();
      const run = runRef.current;
      setPhase('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: side }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        // Closed, stopped or started again meanwhile (a double tap): release this one.
        if (!aliveRef.current || run !== runRef.current) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        if (run !== runRef.current) return; // stopped while the video was starting
        const track = stream.getVideoTracks()[0];
        const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch({ available: !!caps.torch, on: false });
        navigator.mediaDevices
          .enumerateDevices?.()
          .then((list) => aliveRef.current && setCameras(list.filter((d) => d.kind === 'videoinput').length))
          .catch(() => {});
        setPhase('scanning');
        scanLoop();
      } catch (e) {
        if (aliveRef.current && run === runRef.current) setPhase(cameraError(e));
      }
    },
    [facing, scanLoop, stopCamera]
  );

  // Open: what can this browser do, and does it already have the camera permission?
  useEffect(() => {
    aliveRef.current = true;
    let cancelled = false;
    closeRef.current?.focus();
    (async () => {
      const reader = await createDetector();
      if (cancelled) return;
      const detector = reader?.detector ?? null;
      detectorRef.current = detector;
      setCanDetect(!!detector);
      if (!detector) return setPhase('unsupported');
      if (!canUseCamera()) return setPhase('no-camera');
      let state: PermissionState | 'unknown' = 'unknown';
      try {
        state = (await navigator.permissions?.query({ name: 'camera' as PermissionName }))?.state ?? 'unknown';
      } catch {
        state = 'unknown';
      }
      if (cancelled) return;
      if (state === 'granted') void startCamera();
      else if (state === 'denied') setPhase('denied');
      else setPhase('intro');
    })();
    return () => {
      cancelled = true;
      aliveRef.current = false;
      clearTimeout(goRef.current);
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Release the camera when the tab is hidden (the shopper resumes by tapping)
  // and when the page is left or put in the back/forward cache.
  useEffect(() => {
    const onHidden = () => {
      if (document.hidden && streamRef.current) {
        stopCamera();
        setPhase('paused');
      }
    };
    const onLeave = () => stopCamera();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onLeave);
    };
  }, [stopCamera]);

  // Escape closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const on = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
      setTorch({ available: true, on });
    } catch {
      setTorch({ available: false, on: false });
    }
  };

  const flip = () => {
    const side = facing === 'environment' ? 'user' : 'environment';
    setFacing(side);
    void startCamera(side);
  };

  const fromImage = async (file: File | undefined) => {
    if (!file || !detectorRef.current) return;
    stopCamera();
    setPhase('looking');
    try {
      // The file itself (a Blob) is decoded in the browser; nothing is uploaded.
      const codes = await detectorRef.current.detect(file);
      const hit = codes.find((c) => cleanCode(c.rawValue));
      if (hit) await lookup(hit.rawValue);
      else setPhase('no-code-in-image');
    } catch {
      setPhase('no-code-in-image');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    void lookup(typed);
  };

  const openSearch = () => {
    onClose();
    window.salla?.event?.dispatch('search::open');
  };

  const live = phase === 'scanning' || phase === 'starting';
  const message: Partial<Record<Phase, { title: string; text: string; tone?: 'error' }>> = {
    checking: { title: t('blocks.rukn.scan_preparing', 'Getting the scanner ready…'), text: '' },
    paused: {
      title: t('blocks.rukn.scan_paused', 'The camera was paused'),
      text: t('blocks.rukn.scan_paused_text', 'It stops while you are away from this page.'),
    },
    intro: {
      title: t('blocks.rukn.scan_need_camera', 'Camera access is needed'),
      text: t('blocks.rukn.scan_need_camera_text', 'Allow the camera to scan a product barcode and find it in the store.'),
    },
    denied: {
      title: t('blocks.rukn.scan_denied', 'Camera access was declined'),
      text: t('blocks.rukn.scan_denied_text', 'Turn it on for this site in your browser or device settings, or type the code below.'),
      tone: 'error',
    },
    'no-camera': {
      title: t('blocks.rukn.scan_no_camera', 'No camera found'),
      text: t('blocks.rukn.scan_no_camera_text', 'This device has no camera the browser can use. You can type the code below.'),
      tone: 'error',
    },
    busy: {
      title: t('blocks.rukn.scan_busy', 'The camera is in use'),
      text: t('blocks.rukn.scan_busy_text', 'Close the other app using the camera, then try again.'),
      tone: 'error',
    },
    failed: {
      title: t('blocks.rukn.scan_failed', 'The camera could not start'),
      text: t('blocks.rukn.scan_failed_text', 'Try again, or type the code below.'),
      tone: 'error',
    },
    unsupported: {
      title: t('blocks.rukn.scan_unsupported', 'The barcode reader could not start here'),
      text: t('blocks.rukn.scan_unsupported_text', 'You can type the number printed under the barcode.'),
    },
    looking: { title: t('blocks.rukn.scan_looking', 'Looking for the product…'), text: code },
    found: { title: t('blocks.rukn.scan_found', 'Product found'), text: found?.name ?? '' },
    'not-found': {
      title: t('blocks.rukn.scan_not_found', 'No product with this code'),
      text: t('blocks.rukn.scan_not_found_text', 'No product in the store carries this code. Try searching by name.'),
      tone: 'error',
    },
    error: {
      title: t('blocks.rukn.scan_error', 'Could not reach the store'),
      text: t('blocks.rukn.scan_error_text', 'Check your connection and try again.'),
      tone: 'error',
    },
    'no-code-in-image': {
      title: t('blocks.rukn.scan_no_code_image', 'No barcode in this photo'),
      text: t('blocks.rukn.scan_no_code_image_text', 'Choose a clear, close photo of the barcode.'),
      tone: 'error',
    },
  };
  const msg = message[phase];
  const cameraUsable = canDetect && phase !== 'unsupported' && phase !== 'no-camera';

  const dialog = (
    <div className="rk2-scan" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="rk2-scan__top">
        {torch.available && live ? (
          <button
            type="button"
            className={`rk2-scan__round${torch.on ? ' is-on' : ''}`}
            onClick={toggleTorch}
            aria-pressed={torch.on}
            aria-label={t('blocks.rukn.scan_torch', 'Flashlight')}
          >
            <Icon d={ICONS.torch} />
          </button>
        ) : (
          <span />
        )}
        <h2 id={titleId} className="rk2-scan__heading">
          {t('blocks.rukn.scan_title', 'Scan a barcode')}
        </h2>
        <button
          ref={closeRef}
          type="button"
          className="rk2-scan__round"
          onClick={onClose}
          aria-label={t('common.elements.close', 'Close')}
        >
          <Icon d={ICONS.close} />
        </button>
      </div>

      <div className="rk2-scan__stage">
        <video
          ref={videoRef}
          className={`rk2-scan__video${live ? ' is-live' : ''}${facing === 'user' ? ' is-mirrored' : ''}`}
          muted
          playsInline
          autoPlay
          aria-hidden="true"
        />
        {live ? (
          <>
            <div className="rk2-scan__frame" aria-hidden="true">
              <span className="rk2-scan__line" />
            </div>
            {repeat && (
              <div className="rk2-scan__repeat" role="status">
                <span>
                  {t('blocks.rukn.scan_repeat', 'Already checked, no product:')}{' '}
                  <bdi dir="ltr">{repeat}</bdi>
                </span>
                <button type="button" onClick={() => void lookup(repeat)}>
                  {t('blocks.rukn.scan_check_again', 'Check again')}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rk2-scan__badge" aria-hidden="true">
            <span className="rk2-scan__badge-ring">
              <Icon d={phase === 'not-found' || phase === 'looking' ? ICONS.search : ICONS.camera} size={44} />
            </span>
          </div>
        )}
      </div>

      <div className="rk2-scan__panel" aria-live="polite">
        {live ? (
          <p className="rk2-scan__hint">{t('blocks.rukn.scan_hint', 'Point the camera at the barcode')}</p>
        ) : (
          msg && (
            <>
              <p className={`rk2-scan__title${msg.tone === 'error' ? ' is-error' : ''}`}>{msg.title}</p>
              {msg.text && (
                <p className="rk2-scan__text">
                  {phase === 'looking' || phase === 'not-found' ? (
                    <>
                      {phase === 'not-found' && <>{msg.text} </>}
                      <bdi dir="ltr" className="rk2-scan__code">
                        {code}
                      </bdi>
                    </>
                  ) : (
                    msg.text
                  )}
                </p>
              )}
            </>
          )
        )}

        {phase === 'intro' && (
          <button type="button" className="rk2-scan__primary" onClick={() => void startCamera()}>
            {t('blocks.rukn.scan_allow', 'Allow camera access')}
          </button>
        )}
        {phase === 'paused' && (
          <button type="button" className="rk2-scan__primary" onClick={() => void startCamera()}>
            {t('blocks.rukn.scan_resume', 'Resume scanning')}
          </button>
        )}
        {(phase === 'not-found' || phase === 'error' || phase === 'no-code-in-image' || phase === 'busy' || phase === 'failed') &&
          cameraUsable && (
            <button type="button" className="rk2-scan__primary" onClick={() => void startCamera()}>
              {t('blocks.rukn.scan_again', 'Scan again')}
            </button>
          )}
        {phase === 'denied' && (
          // After the shopper turns the permission on in the settings.
          <button type="button" className="rk2-scan__secondary" onClick={() => void startCamera()}>
            {t('blocks.rukn.scan_retry', 'Try again')}
          </button>
        )}
        {phase === 'error' && (
          <button type="button" className="rk2-scan__secondary" onClick={() => void lookup(code)}>
            {t('blocks.rukn.scan_retry', 'Try again')}
          </button>
        )}
        {(phase === 'not-found' || phase === 'error') && (
          <button type="button" className="rk2-scan__secondary" onClick={openSearch}>
            <Icon d={ICONS.search} size={18} />
            {t('blocks.rukn.scan_search_name', 'Search by name')}
          </button>
        )}

        {phase !== 'looking' && phase !== 'found' && phase !== 'checking' && (
          <form className="rk2-scan__manual" onSubmit={submitTyped}>
            <label htmlFor={inputId} className="sr-only">
              {t('blocks.rukn.scan_type_code', 'Type the barcode number')}
            </label>
            <input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              inputMode="text"
              autoComplete="off"
              enterKeyHint="search"
              dir="ltr"
              placeholder={t('blocks.rukn.scan_type_code', 'Type the barcode number')}
            />
            <button type="submit" disabled={!cleanCode(typed)}>
              {t('blocks.rukn.scan_find', 'Find')}
            </button>
          </form>
        )}

        {canDetect && phase !== 'looking' && phase !== 'found' && (
          <>
            <button type="button" className="rk2-scan__gallery" onClick={() => fileRef.current?.click()}>
              <span>
                <strong>{t('blocks.rukn.scan_from_photo', 'Scan from a photo')}</strong>
                <small>{t('blocks.rukn.scan_from_photo_text', 'Choose a barcode photo from your gallery')}</small>
              </span>
              <Icon d={ICONS.image} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void fromImage(e.target.files?.[0])}
            />
          </>
        )}
      </div>

      {live && cameras > 1 && (
        <div className="rk2-scan__bottom">
          <button type="button" className="rk2-scan__round" onClick={flip} aria-label={t('blocks.rukn.scan_flip', 'Switch camera')}>
            <Icon d={ICONS.flip} />
          </button>
        </div>
      )}
    </div>
  );

  return typeof document === 'undefined' ? null : createPortal(dialog, document.body);
}
