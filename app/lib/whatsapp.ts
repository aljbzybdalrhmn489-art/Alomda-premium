/**
 * The official WhatsApp click-to-chat link (`https://wa.me/<number>?text=…`)
 * for the store's own WhatsApp: opens the app on a phone that has it, and
 * WhatsApp Web / the wa.me page on a computer. No unofficial API.
 *
 * `value` is the merchant's number or link (the `footer_whatsapp` theme
 * setting, else `store.contacts.whatsapp`):
 * - a number in international form (`9665…`, `+966 5…`, `00966…`) becomes
 *   `wa.me/<digits>`;
 * - a `wa.me` / `api.whatsapp.com` link is kept, with the message added;
 * - anything else, a local number (`05…`) included, gives `undefined`: no
 *   country code is guessed, so the button never opens a wrong chat.
 */
export function whatsappChatUrl(value: unknown, message?: string): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const raw = String(value).trim();
  if (!raw) return undefined;

  let url: URL;
  if (/^https?:\/\//i.test(raw)) {
    try {
      url = new URL(raw);
    } catch {
      return undefined;
    }
    const host = url.hostname.replace(/^www\./, '');
    if (host !== 'wa.me' && host !== 'api.whatsapp.com') return undefined;
    url.protocol = 'https:';
  } else {
    if (/[a-z]/i.test(raw)) return undefined;
    const digits = raw.replace(/\D/g, '').replace(/^00/, '');
    // E.164: up to 15 digits, never starting with 0 (that is a local number)
    if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return undefined;
    url = new URL(`https://wa.me/${digits}`);
  }

  const text = message?.trim();
  const href = url.toString();
  if (!text || url.searchParams.has('text')) return href;
  // `%20` for spaces, as WhatsApp's own examples (URLSearchParams would write `+`)
  return `${href}${url.search ? '&' : '?'}text=${encodeURIComponent(text)}`;
}
