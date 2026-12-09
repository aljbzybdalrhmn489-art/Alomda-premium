import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

const findBySku = vi.fn();
const list = vi.fn();
const navigate = vi.fn();
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({ product: { findBySku: (s: string) => findBySku(s), list: (o: unknown) => list(o) } }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useDocumentClass', () => ({ useDocumentClass: () => {} }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({ useTranslation: () => ({ t: (_k: string, f?: string) => f ?? _k }) }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({ useNavigate: () => navigate }));
// The fallback reader (ZXing / WebAssembly): `engineOk` false = it could not start.
let engineOk = true;
const engineLoaded = vi.fn();
vi.mock('../../../app/lib/barcodeEngine', () => {
  engineLoaded();
  return {
    BarcodeDetector: class {
      static getSupportedFormats = async () => ['ean_13', 'qr_code'];
      detect = async () => detected;
    },
    prepareReader: async () => engineOk,
  };
});

import BarcodeScanner from '../../../app/components/home/rukn/BarcodeScanner';

const gone = () => Object.assign(new Error('gone'), { response: { status: 410 } });
let getUserMedia: ReturnType<typeof vi.fn>;
let permission: string;
let detected: { rawValue: string; format: string }[];
const stop = vi.fn();

function install({ detector = true } = {}) {
  const w = window as unknown as Record<string, unknown>;
  if (detector) {
    w.BarcodeDetector = class {
      static getSupportedFormats = async () => ['ean_13', 'qr_code'];
      detect = async () => detected;
    };
  } else delete w.BarcodeDetector;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: (...a: unknown[]) => getUserMedia(...a), enumerateDevices: async () => [{ kind: 'videoinput' }] } });
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: permission }) } });
}

beforeEach(() => {
  engineOk = true;
  permission = 'prompt';
  detected = [];
  findBySku.mockReset();
  list.mockReset();
  navigate.mockReset();
  stop.mockReset();
  getUserMedia = vi.fn();
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: () => Promise.resolve() });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => 4 });
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, writable: true, value: null });
});
afterEach(() => {
  delete (window as unknown as Record<string, unknown>).BarcodeDetector;
  delete (window as { salla?: unknown }).salla;
});

const stream = () => ({ getTracks: () => [{ stop }], getVideoTracks: () => [{ stop, getCapabilities: () => ({}) }] });

describe('BarcodeScanner', () => {
  it('does not touch the camera before the shopper allows it', async () => {
    install();
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('Camera access is needed');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('says so when the shopper declines the camera, and keeps manual entry', async () => {
    install();
    getUserMedia.mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    render(<BarcodeScanner onClose={() => {}} />);
    fireEvent.click(await screen.findByText('Allow camera access'));
    await screen.findByText('Camera access was declined');
    expect(screen.getByPlaceholderText('Type the barcode number')).toBeTruthy();
  });

  it('uses the fallback reader where the browser has none (iOS, Windows), camera still asked only on tap', async () => {
    install({ detector: false });
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('Camera access is needed');
    expect(engineLoaded).toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByText('Scan from a photo')).toBeTruthy();
  });

  it('says the reader could not start when the fallback fails, and keeps manual entry', async () => {
    install({ detector: false });
    engineOk = false;
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('The barcode reader could not start here');
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.queryByText('Scan from a photo')).toBeNull();
    expect(screen.getByPlaceholderText('Type the barcode number')).toBeTruthy();
  });

  it('says there is no camera, keeps photo and manual entry', async () => {
    install();
    getUserMedia.mockRejectedValue(Object.assign(new Error('none'), { name: 'NotFoundError' }));
    render(<BarcodeScanner onClose={() => {}} />);
    fireEvent.click(await screen.findByText('Allow camera access'));
    await screen.findByText('No camera found');
    expect(screen.getByText('Scan from a photo')).toBeTruthy();
    expect(screen.getByPlaceholderText('Type the barcode number')).toBeTruthy();
  });

  it('releases the camera when closed while scanning', async () => {
    install();
    permission = 'granted';
    getUserMedia.mockResolvedValue(stream());
    const { unmount } = render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('Point the camera at the barcode');
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('releases the camera when the tab is hidden, and resumes on tap', async () => {
    install();
    permission = 'granted';
    getUserMedia.mockResolvedValue(stream());
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('Point the camera at the barcode');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    expect(stop).toHaveBeenCalled();
    fireEvent.click(await screen.findByText('Resume scanning'));
    await screen.findByText('Point the camera at the barcode');
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('does not look the same unknown code up twice, unless asked', async () => {
    install();
    permission = 'granted';
    detected = [{ rawValue: 'REPEAT-1', format: 'code_128' }];
    getUserMedia.mockResolvedValue(stream());
    findBySku.mockRejectedValue(gone());
    list.mockResolvedValue({ items: [] });
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('No product with this code', undefined, { timeout: 3000 });
    expect(findBySku).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Scan again'));
    await screen.findByText('REPEAT-1', undefined, { timeout: 3000 });
    expect(screen.getByText(/Already checked/)).toBeTruthy();
    expect(findBySku).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Check again'));
    await screen.findByText('No product with this code', undefined, { timeout: 3000 });
    expect(findBySku).toHaveBeenCalledTimes(2);
  });

  it('scans a code from the camera and opens the matching product', async () => {
    install();
    permission = 'granted';
    detected = [{ rawValue: '6281007012348', format: 'ean_13' }];
    getUserMedia.mockResolvedValue(stream());
    findBySku.mockRejectedValue(gone());
    list.mockResolvedValue({ items: [{ id: 9, name: 'عطر', url: '/ar/perfume/p9', gtin: '6281007012348' }] });
    const onClose = vi.fn();
    render(<BarcodeScanner onClose={onClose} />);
    await screen.findByText('Product found', undefined, { timeout: 3000 });
    expect(stop).toHaveBeenCalled();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/ar/perfume/p9'), { timeout: 2000 });
    expect(onClose).toHaveBeenCalled();
  });

  it('a typed code no product has: not found, then search by name', async () => {
    install({ detector: false });
    findBySku.mockRejectedValue(gone());
    list.mockResolvedValue({ items: [{ id: 1, url: '/p1', sku: 'OTHER' }] });
    const dispatch = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { dispatch } };
    const onClose = vi.fn();
    render(<BarcodeScanner onClose={onClose} />);
    await screen.findByText('Camera access is needed');
    fireEvent.change(screen.getByPlaceholderText('Type the barcode number'), { target: { value: 'NOPE-1' } });
    await act(async () => {
      fireEvent.submit(screen.getByPlaceholderText('Type the barcode number').closest('form')!);
    });
    await screen.findByText('No product with this code');
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Search by name'));
    expect(onClose).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith('search::open');
  });

  it('a lookup that cannot reach the store says so', async () => {
    install({ detector: false });
    findBySku.mockRejectedValue(new Error('offline'));
    list.mockRejectedValue(new Error('offline'));
    render(<BarcodeScanner onClose={() => {}} />);
    await screen.findByText('Camera access is needed');
    fireEvent.change(screen.getByPlaceholderText('Type the barcode number'), { target: { value: '123' } });
    await act(async () => {
      fireEvent.submit(screen.getByPlaceholderText('Type the barcode number').closest('form')!);
    });
    await screen.findByText('Could not reach the store');
  });
});
