import { useRouterState } from '@tanstack/react-router';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { CART_ROUTE_ID } from '../../lib/routeIds';
import { whatsappChatUrl } from '../../lib/whatsapp';

type WhatsAppSettings = {
  footer_whatsapp?: unknown;
  whatsapp_float?: unknown;
  whatsapp_message?: unknown;
};

/**
 * The floating "chat with us on WhatsApp" button: one per page, at the bottom
 * on the inline-end side (bottom-left in Arabic, bottom-right in English),
 * above the phone bottom bar. It opens the store's WhatsApp chat with an
 * optional pre-filled message (`lib/whatsapp.ts`).
 *
 * Shown only with a valid store number: the theme's `footer_whatsapp` setting,
 * else the WhatsApp in the store's Salla contacts. The merchant can turn it off
 * (`whatsapp_float`). Left out of the cart, so it never sits over checkout.
 * Styling: `04-components/whatsapp-float.scss`.
 */
export function WhatsAppFloat() {
  const { store, theme } = useTwilight();
  const { t } = useTranslation();
  const onCart = useRouterState({
    select: (state) => state.matches.some((m) => m.routeId === CART_ROUTE_ID),
  });

  const settings = (theme?.settings ?? {}) as WhatsAppSettings;
  if (settings.whatsapp_float === false || onCart) return null;

  const contacts = (store?.contacts ?? {}) as { whatsapp?: unknown };
  const custom = typeof settings.whatsapp_message === 'string' ? settings.whatsapp_message.trim() : '';
  const message = custom || t('blocks.rukn.whatsapp_message', 'Hello, I would like to ask about your products');
  const href =
    whatsappChatUrl(settings.footer_whatsapp, message) ?? whatsappChatUrl(contacts.whatsapp, message);
  if (!href) return null;

  const label = t('blocks.rukn.whatsapp_float', 'Chat with us on WhatsApp');
  return (
    <a
      className="wa-float"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
    >
      <i className="sicon-whatsapp" aria-hidden="true" />
      <span className="wa-float__text">{t('blocks.rukn.whatsapp_float_short', 'WhatsApp')}</span>
    </a>
  );
}
