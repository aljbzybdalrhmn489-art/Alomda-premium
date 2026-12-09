import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useDeliveryLocation } from '../../hooks/useDeliveryLocation';

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <path
        d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/**
 * The theme's entry to Salla's delivery location picker (`<salla-bullet-delivery>`):
 * the place Salla already holds for this shopper, or "Choose delivery location".
 * It only asks the picker to open (Salla's documented event); choosing, saving
 * and syncing the place stay inside Salla's component. Renders nothing when the
 * store has no picker, or when Salla mounts its own header button instead.
 * Styling: `06-brand/rukn-shop.scss` (`.rk2-delivery`).
 */
export function DeliveryLocationButton({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const delivery = useDeliveryLocation();
  if (!delivery.showEntry) return null;
  return (
    <button
      type="button"
      className={`rk2-delivery${className ? ` ${className}` : ''}`}
      onClick={delivery.open}
      aria-haspopup="dialog"
    >
      <span className="rk2-delivery__icon">
        <PinIcon />
      </span>
      <span className="rk2-delivery__text">
        {delivery.text ? (
          <>
            <small>{t('blocks.rukn.delivery_to', 'Delivering to')}</small>
            <strong>{delivery.text}</strong>
          </>
        ) : (
          <strong>{t('blocks.rukn.delivery_choose', 'Choose delivery location')}</strong>
        )}
      </span>
      <i className="sicon-keyboard_arrow_down rk2-delivery__chevron" aria-hidden="true" />
    </button>
  );
}
