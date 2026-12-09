import { describe, it, expect, vi, afterEach } from 'vitest';
import { deliveryLocationText, deliveryPickerEnabled, openDeliveryPicker } from '../../app/lib/delivery';

describe('delivery location', () => {
  it('needs both the platform feature and the merchant switch', () => {
    expect(deliveryPickerEnabled({ features: ['bullet-delivery-v2'], settings: { bullet_delivery: { enabled: true } } })).toBe(true);
    expect(deliveryPickerEnabled({ features: ['bullet-delivery-v2'], settings: { bullet_delivery: { enabled: false } } })).toBe(false);
    expect(deliveryPickerEnabled({ features: [], settings: { bullet_delivery: { enabled: true } } })).toBe(false);
    expect(deliveryPickerEnabled({ features: ['bullet-delivery-v2'], settings: { bullet_delivery: 'x' } })).toBe(false);
    expect(deliveryPickerEnabled(null)).toBe(false);
  });
  it('shows only what Salla knows', () => {
    expect(deliveryLocationText(null)).toBe('');
    expect(deliveryLocationText({})).toBe('');
    expect(deliveryLocationText({ display_text: 'التوصيل إلى: الرياض' })).toBe('الرياض');
    expect(deliveryLocationText({ city: { name: 'جدة' }, district: 'الروضة' })).toBe('الروضة، جدة');
    expect(deliveryLocationText({ branch_name: 'فرع العليا' })).toBe('فرع العليا');
  });
  afterEach(() => {
    delete (window as { salla?: unknown }).salla;
  });
  it("opens Salla's picker by its event", () => {
    const emit = vi.fn();
    (window as unknown as { salla: unknown }).salla = { event: { emit } };
    openDeliveryPicker();
    expect(emit).toHaveBeenCalledWith('salla::bullet-delivery.modal.open.requested');
  });
});
