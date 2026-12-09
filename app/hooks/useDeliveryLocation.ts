import { useEffect, useState } from 'react';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { deliveryLocationText, deliveryPickerEnabled, openDeliveryPicker, sallaHeaderEntry } from '../lib/delivery';

/**
 * The delivery location bar's state: whether the store has Salla's picker on,
 * the place Salla already knows for this shopper (sent with the page, so the
 * server and the first client render agree), updated live when the shopper
 * confirms a new one in the picker (its `headerContextUpdate` event bubbles to
 * the window). Never asks for the device's location. `showEntry`: the theme
 * draws its own entry (Salla's own header button is off).
 */
export function useDeliveryLocation(): { enabled: boolean; showEntry: boolean; text: string; open: () => void } {
  const { store } = useTwilight();
  const s = store as Parameters<typeof deliveryPickerEnabled>[0];
  const enabled = deliveryPickerEnabled(s);
  const [text, setText] = useState(() => deliveryLocationText(s?.shipping?.delivery_location));

  useEffect(() => {
    if (!enabled) return;
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ display_text?: string; city?: string; district?: string; branch_name?: string }>).detail;
      const next = deliveryLocationText(detail);
      if (next) setText(next);
    };
    window.addEventListener('headerContextUpdate', onUpdate);
    return () => window.removeEventListener('headerContextUpdate', onUpdate);
  }, [enabled]);

  return { enabled, showEntry: enabled && !sallaHeaderEntry(s), text, open: openDeliveryPicker };
}
