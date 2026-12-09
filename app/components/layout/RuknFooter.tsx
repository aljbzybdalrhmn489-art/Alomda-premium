import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SallaPayments } from '@salla.sa/twilight-components-react/payments';
import { SallaSocial } from '@salla.sa/twilight-components-react/social';
import { SallaTrustBadges } from '@salla.sa/twilight-components-react/trust-badges';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';
import { MadeWithSalla } from '@salla.sa/twilight-theme-engine/layout';
import { menu } from '@salla.sa/twilight-theme-engine/api/menu';
import { RUKN_FEATURE_ICONS } from '../home/rukn/RuknFeatures';
import { choice, enabled, flag, linkUrl, rowText, rowValue, rows, text } from '../home/rukn/fields';
import { FooterSbc, FooterTax } from './FooterOfficial';
import { useHydrated } from '../../hooks/useHydrated';

/* ------------------------------------------------------------------ data */

/** Line icons for the "important links" cards (24×24, stroke = currentColor). */
const LINK_ICONS: Record<string, ReactNode> = {
  privacy: (
    <>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3z" />
      <rect x="9" y="11" width="6" height="4.6" rx="1" />
      <path d="M10.2 11V9.8a1.8 1.8 0 013.6 0V11" />
    </>
  ),
  shipping: RUKN_FEATURE_ICONS.delivery,
  usage: (
    <>
      <circle cx="10" cy="8" r="3.5" />
      <path d="M3.5 20c.4-3.6 3.1-6 6.5-6 1.2 0 2.3.3 3.2.8" />
      <circle cx="17.5" cy="17.5" r="2" />
      <path d="M17.5 13.8v1.7M17.5 19.5v1.7M21.2 17.5h-1.7M15.5 17.5h-1.7" />
    </>
  ),
  returns: RUKN_FEATURE_ICONS.returns,
  faq: (
    <>
      <path d="M4 12a8 8 0 118 8H5l1.6-2.4A7.9 7.9 0 014 12z" />
      <path d="M9.9 9.6a2.2 2.2 0 014.2.9c0 1.5-2.1 1.8-2.1 3.2M12 16.3v.1" />
    </>
  ),
  terms: (
    <>
      <path d="M6 3.5h9l3.5 3.5v13.5H6z" />
      <path d="M9 9.5h6M9 12.5h6M9 15.5h2.5M13.3 16.6l1.4 1.4 2.8-2.9" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.2M12 7.8v.1" />
    </>
  ),
  contact: RUKN_FEATURE_ICONS.support,
  blog: (
    <path d="M4 5.5c2.7-1 5.3-1 8 .8 2.7-1.8 5.3-1.8 8-.8v13c-2.7-1-5.3-1-8 .8-2.7-1.8-5.3-1.8-8-.8zM12 6.3v13" />
  ),
  page: (
    <>
      <path d="M6 3.5h9l3.5 3.5v13.5H6z" />
      <path d="M9 10h6M9 13h6M9 16h4" />
    </>
  ),
};

/** Words in a link's title that pick its icon, first match wins (Arabic and English). */
const ICON_WORDS: [string, RegExp][] = [
  ['privacy', /خصوص|privacy/i],
  ['returns', /استبدال|استرجاع|ارجاع|إرجاع|return|refund|exchange/i],
  ['shipping', /شحن|توصيل|shipping|delivery/i],
  ['terms', /شروط|أحكام|احكام|terms|conditions/i],
  ['usage', /استخدام|usage|terms of use/i],
  ['faq', /أسئلة|اسئلة|الأسئلة|faq|questions/i],
  ['contact', /تواصل|اتصل|contact/i],
  ['blog', /مدونة|المدونة|blog/i],
  ['about', /عن المتجر|من نحن|فريق|about|team/i],
];

/**
 * The icon of an important link: the one the merchant picked, otherwise the
 * one its title suggests ("سياسة الخصوصية" → shield), otherwise a page.
 * Exported for tests.
 */
export function linkIconKey(picked: unknown, title: string): string {
  const key = choice(picked);
  if (key && key !== 'auto' && key in LINK_ICONS) return key;
  return ICON_WORDS.find(([, words]) => words.test(title))?.[0] ?? 'page';
}

export interface FooterLink {
  title: string;
  url: string;
  icon: string;
}

/** The name the dashboard gives a picked page (`{ label }`, `{ name }` or `{ title }`). */
const pickedName = (v: unknown): string | undefined => {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as { label?: unknown; name?: unknown; title?: unknown };
  return text(o.label) ?? text(o.name) ?? text(o.title);
};

/**
 * The footer's important links: the merchant's own list (`footer_links`) when
 * it has any usable row, otherwise the store's footer menu from the Salla
 * dashboard, as it is. Never invented: a row without a link, or without a
 * title and a page name, is left out. Exported for tests.
 */
export function footerLinks(
  settingRows: unknown,
  menuItems: { title?: unknown; url?: unknown }[] | undefined
): FooterLink[] {
  const own = rows(settingRows).flatMap((row) => {
    const value = rowValue(row, 'footer_links', 'url');
    const url = linkUrl(value);
    const title = rowText(row, 'footer_links', 'title') ?? pickedName(value);
    if (!url || url === '#' || !title) return [];
    return [{ title, url, icon: linkIconKey(rowValue(row, 'footer_links', 'icon'), title) }];
  });
  if (own.length) return own;
  return (menuItems ?? []).flatMap((item) => {
    const title = text(item.title);
    const url = linkUrl(item.url);
    return title && url ? [{ title, url, icon: linkIconKey(undefined, title) }] : [];
  });
}

/**
 * A WhatsApp chat link from the merchant's value: a link as it is, or a number
 * in international form (`966 5x…`, `+966…`, `00966…`) as `wa.me`. Nothing for
 * anything else, so no button points nowhere. Exported for tests.
 */
export function whatsappHref(value: unknown): string | undefined {
  const raw = text(value);
  if (!raw) return undefined;
  if (/^https?:\/\//i.test(raw)) return linkUrl(raw);
  const digits = raw.replace(/\D/g, '').replace(/^00/, '');
  return digits.length >= 8 ? `https://wa.me/${digits}` : undefined;
}

/** A `tel:` link from a written phone number (keeps a leading `+`). Exported for tests. */
export function telHref(value: string): string | undefined {
  const digits = value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return digits.replace('+', '').length >= 5 ? `tel:${digits}` : undefined;
}

export type FooterSettings = {
  footer_links?: unknown;
  footer_phone?: unknown;
  footer_whatsapp?: unknown;
  footer_address?: unknown;
  footer_commercial_number?: unknown;
  footer_features_enabled?: unknown;
  footer_features?: unknown;
  footer_skyline?: unknown;
  header_wordmark?: unknown;
  header_wordmark_text?: unknown;
  header_wordmark_latin?: unknown;
  header_wordmark_tagline?: unknown;
  header_wordmark_show_logo?: unknown;
};

/* ------------------------------------------------------------- pieces */

const Svg = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/** A small gold sprig beside a heading; mirrored on the other side. */
const Sprig = ({ flip }: { flip?: boolean }) => (
  <svg
    className={`rk2-footer__sprig${flip ? ' rk2-footer__sprig--flip' : ''}`}
    viewBox="0 0 64 16"
    width="64"
    height="16"
    fill="none"
    aria-hidden="true"
  >
    <path d="M2 12h40" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M42 12c4-7 11-9 18-8-3 6-10 9-18 8z" fill="currentColor" opacity=".85" />
    <path d="M44 12c2-3 5-4 8-4" stroke="#fff" strokeWidth=".8" strokeLinecap="round" opacity=".6" />
  </svg>
);

/** Section heading with sprigs, as in the reference ("روابط مهمة"). */
function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="rk2-footer__title-row">
      <Sprig />
      <h2 id={id} className="rk2-footer__title">
        {children}
      </h2>
      <Sprig flip />
    </div>
  );
}

/** Brand head: the header's typographic wordmark when chosen, else the store logo. */
function FooterBrand({ s }: { s: FooterSettings }) {
  const { store } = useTwilight();
  const name = text(s.header_wordmark_text) ?? store?.name;
  const latin = text(s.header_wordmark_latin);
  const tagline = text(s.header_wordmark_tagline);
  const wordmark = s.header_wordmark === true || !store?.logo;
  return (
    <div className="rk2-footer__head">
      <Link to="/" className="rk2-footer__brand" aria-label={store?.name || 'Store'}>
        {wordmark ? (
          <span className="rk2-footer__wordmark" aria-hidden="true">
            {s.header_wordmark_show_logo === true && store?.logo && (
              <img className="rk2-footer__emblem" src={store.logo} alt="" width={56} height={32} loading="lazy" />
            )}
            <span className="rk2-footer__name">{name}</span>
            {latin && <span className="rk2-footer__latin">{latin}</span>}
          </span>
        ) : (
          <span className="rk2-footer__logo">
            <Image src={store.logo} alt="" width={150} height={56} objectFit="contain" />
          </span>
        )}
      </Link>
      {tagline && <p className="rk2-footer__tagline">{tagline}</p>}
    </div>
  );
}

function ImportantLinks({ links }: { links: FooterLink[] }) {
  const { t } = useTranslation();
  if (!links.length) return null;
  return (
    <section className="rk2-footer__section rk2-footer__links" aria-labelledby="rk2-footer-links">
      <SectionTitle id="rk2-footer-links">
        {t('blocks.footer.important_links', 'Important links')}
      </SectionTitle>
      <ul className="rk2-footer__link-grid">
        {links.map((link) => (
          <li key={`${link.url}|${link.title}`}>
            <Link to={link.url} className="rk2-footer__link">
              <Svg className="rk2-footer__link-icon">{LINK_ICONS[link.icon] ?? LINK_ICONS.page}</Svg>
              <span className="rk2-footer__link-text">{link.title}</span>
              <Svg className="rk2-footer__link-chevron">
                <path d="M14.5 6l-6 6 6 6" />
              </Svg>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contact({ s }: { s: FooterSettings }) {
  const { store } = useTwilight();
  const { t } = useTranslation();
  const contacts = store?.contacts ?? {};
  const phone = text(s.footer_phone) ?? text(contacts.phone) ?? text(contacts.mobile);
  const phoneHref = phone ? telHref(phone) : undefined;
  const whatsapp = whatsappHref(s.footer_whatsapp) ?? whatsappHref(contacts.whatsapp);
  const email = text(contacts.email);
  const address = text(s.footer_address);
  const hasSocial = Object.values(store?.social ?? {}).some(Boolean);
  if (!phoneHref && !whatsapp && !email && !address && !hasSocial) return null;

  return (
    <section className="rk2-footer__section rk2-footer__contact" aria-labelledby="rk2-footer-contact">
      <div className="rk2-footer__contact-head">
        <Svg className="rk2-footer__contact-icon">{RUKN_FEATURE_ICONS.support}</Svg>
        <h2 id="rk2-footer-contact" className="rk2-footer__title">
          {t('blocks.rukn.footer_contact_title', 'Contact us')}
        </h2>
      </div>
      <p className="rk2-footer__contact-text">
        {t('blocks.rukn.footer_contact_text', 'We are glad to help and answer your questions')}
      </p>
      {(whatsapp || phoneHref) && (
        <div className="rk2-footer__contact-actions">
          {whatsapp && (
            <a className="rk2-footer__btn rk2-footer__btn--whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
              <i className="sicon-whatsapp" aria-hidden="true" />
              <span>{t('blocks.rukn.footer_whatsapp', 'Chat on WhatsApp')}</span>
            </a>
          )}
          {phoneHref && phone && (
            <a
              className="rk2-footer__btn rk2-footer__btn--phone"
              href={phoneHref}
              aria-label={`${t('blocks.rukn.footer_call', 'Call us')} ${phone}`}
            >
              <span className="rk2-footer__btn-badge" aria-hidden="true">
                <i className="sicon-phone" />
              </span>
              <bdi dir="ltr">{phone}</bdi>
            </a>
          )}
        </div>
      )}
      {(email || address) && (
        <ul className="rk2-footer__contact-list">
          {email && (
            <li>
              <i className="sicon-mail" aria-hidden="true" />
              <a href={`mailto:${email}`}>
                <bdi dir="ltr">{email}</bdi>
              </a>
            </li>
          )}
          {address && (
            <li>
              <i className="sicon-location" aria-hidden="true" />
              <span>{address}</span>
            </li>
          )}
        </ul>
      )}
      {hasSocial && <SallaSocial className="rk2-footer__social" />}
    </section>
  );
}

/** One "label / number" registration, with its rosette. */
function Registration({ label, value }: { label: string; value: string }) {
  return (
    <div className="rk2-footer__reg">
      <Svg className="rk2-footer__reg-icon">
        <circle cx="12" cy="9" r="5.5" />
        <path d="M12 6.4l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" />
        <path d="M8.6 13.4L7 20l3-1.6L12 20l2-1.6 3 1.6-1.6-6.6" />
      </Svg>
      <div>
        <p className="rk2-footer__reg-label">{label}</p>
        <b className="rk2-footer__reg-value" dir="ltr">
          {value}
        </b>
      </div>
    </div>
  );
}

/**
 * The store's official details, only the ones it really has: commercial
 * registration and freelance certificate (Salla store settings, or the theme
 * setting for a registration not entered there), the VAT number with its
 * certificate, the Saudi Business Center badge and Salla trust badges.
 */
function Official({ s }: { s: FooterSettings }) {
  const { store } = useTwilight();
  const { t } = useTranslation();
  const settings = store?.settings;
  const cr = text(s.footer_commercial_number) ?? text(settings?.commercial_number);
  const freelance = text(settings?.freelance_number);
  const tax = text(settings?.tax?.number);
  const sbc = text(settings?.certificate?.id);
  if (!cr && !freelance && !tax && !sbc) return null;
  return (
    <section className="rk2-footer__official" aria-label={t('blocks.rukn.footer_official', 'Official store details')}>
      {cr && <Registration label={t('blocks.rukn.footer_cr', 'Commercial registration')} value={cr} />}
      {freelance && (
        <Registration label={t('blocks.rukn.footer_freelance', 'Freelance certificate')} value={freelance} />
      )}
      <FooterTax dark={false} />
      <FooterSbc dark={false} />
      <SallaTrustBadges />
    </section>
  );
}

/** The merchant's own store features: off, and empty, until they write them. */
function Features({ s }: { s: FooterSettings }) {
  const { t } = useTranslation();
  if (!flag(s.footer_features_enabled, false)) return null;
  const items = rows(s.footer_features)
    .filter((row) => enabled(rowValue(row, 'footer_features', 'enabled')))
    .map((row) => {
      const icon = choice(rowValue(row, 'footer_features', 'icon'));
      return {
        icon: icon in RUKN_FEATURE_ICONS ? icon : 'shield',
        title: rowText(row, 'footer_features', 'title'),
      };
    })
    .filter((item): item is { icon: string; title: string } => Boolean(item.title))
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <ul
      className={`rk2-footer__features rk2-footer__features--${items.length}`}
      aria-label={t('blocks.rukn.footer_features', 'Store features')}
    >
      {items.map((item) => (
        <li key={item.title} className="rk2-footer__feature">
          <Svg className="rk2-footer__feature-icon">{RUKN_FEATURE_ICONS[item.icon]}</Svg>
          <span>{item.title}</span>
        </li>
      ))}
    </ul>
  );
}

/** A light line drawing of a Saudi skyline with palms, above the bottom edge. */
const Skyline = () => (
  <svg
    className="rk2-footer__skyline"
    viewBox="0 0 1200 140"
    preserveAspectRatio="xMidYMax meet"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {/* palms */}
    <path d="M70 140V78M70 80c-14-12-30-12-40-4M70 80c-4-16-16-24-30-24M70 80c4-16 18-24 32-22M70 80c14-12 30-10 38 0M70 80c-2-14 2-26 10-32" />
    <path d="M1130 140V78M1130 80c14-12 30-12 40-4M1130 80c4-16 16-24 30-24M1130 80c-4-16-18-24-32-22M1130 80c-14-12-30-10-38 0M1130 80c2-14-2-26-10-32" />
    <path d="M820 140v-40M820 102c-9-8-20-8-26-3M820 102c-3-10-10-15-19-15M820 102c3-10 11-15 20-14M820 102c9-8 19-6 24 0" />
    {/* low buildings */}
    <path d="M330 140v-40h34v40M372 140v-58h28v58M408 140v-30h40v30M456 140v-70h26v70M690 140v-52h30v52M728 140v-34h44v34M860 140v-46h32v46M900 140v-64h26v64M934 140v-28h40v28" />
    <path d="M378 92h16M378 104h16M378 116h16M462 84h14M462 98h14M462 112h14M906 92h14M906 106h14M696 102h18M696 116h18" />
    {/* needle tower with a sphere */}
    <path d="M500 140v-56l18-36 18 36v56M518 48V34M510 84h16" />
    <circle cx="518" cy="66" r="6" />
    {/* tall tower with an arched opening at the top */}
    <path d="M574 140V40c0-14 9-26 26-34 17 8 26 20 26 34v100" />
    <path d="M588 40c0-9 5-17 12-21 7 4 12 12 12 21v8h-24z" />
    <path d="M582 70h36M582 92h36M582 114h36" />
    {/* slim towers */}
    <path d="M640 140V62h22v78M646 74h10M646 90h10M646 106h10M776 140V76l12-14 12 14v64" />
  </svg>
);

/* ------------------------------------------------------------------ main */

/**
 * Rukn Rawai Al Khaleej footer (`footer_style: rukn`), the home page only (other
 * pages get `RuknFooterCompact`, chosen in `Footer`): purple
 * brand head with a curved gold edge, important links as soft cards, contact
 * (phone, WhatsApp, email, address), the store's official registrations, the
 * merchant's own features, the payment methods enabled in the store
 * (`<salla-payments>`), and a curved purple bottom edge with the copyright.
 * Everything comes from the store's Salla settings or the theme settings;
 * a piece the store has no data for is not drawn. Rendered by `Footer` in its
 * place (one `<footer>`), so the hook slots and the copyright slot stay.
 * Styling: `06-brand/rukn-footer.scss`.
 */
/**
 * The footer's important links (the merchant's `footer_links`, else the store's
 * footer menu), shared by the full and the compact footer.
 */
/** The important links the footer shows (also the phone menu drawer's FAQ and policies). */
export function useFooterLinks(s: FooterSettings): FooterLink[] {
  const { locale } = useTranslation();
  // The store's footer menu, only when the merchant's own list has no usable link
  // (same query as the classic footer, so the two share the cache).
  const hasOwnLinks = footerLinks(s.footer_links, []).length > 0;
  const { data: menuItems } = useQuery({
    queryKey: ['menus', 'footer', locale],
    queryFn: () => menu.footer(),
    staleTime: 5 * 60 * 1000,
    enabled: !hasOwnLinks,
  });
  // The menu query is started during SSR and its result reaches the client with
  // the page, after the server has already drawn the footer without it: reading
  // it only once hydrated keeps the first client render equal to the server's.
  const hydrated = useHydrated();
  return footerLinks(s.footer_links, hydrated ? menuItems : undefined);
}

/** "© 2026 Store. All rights reserved." with Salla's `copyright` hook slot. */
function Copyright() {
  const { store } = useTwilight();
  const { t } = useTranslation();
  const year = new Date().getFullYear();
  return (
    <p className="rk2-footer__copyright">
      <HookSlot
        name="copyright"
        context={{ storeName: store.name }}
        fallback={
          <>
            © <bdi>{year}</bdi>{' '}
            <Link to="/" className="rk2-footer__store">
              {store.name}
            </Link>
            {'. '}
            {t('blocks.rukn.footer_rights', 'All rights reserved.')}
            <MadeWithSalla className="ms-2" />
          </>
        }
      />
    </p>
  );
}

export function RuknFooter() {
  const { theme } = useTwilight();
  const { t } = useTranslation();
  const s = (theme?.settings ?? {}) as FooterSettings;
  const links = useFooterLinks(s);

  return (
    <footer className="rk2-footer" suppressHydrationWarning>
      <HookSlot name="footer:start" />
      <FooterBrand s={s} />

      <div className="container rk2-footer__body">
        <ImportantLinks links={links} />
        <div className="rk2-footer__side">
          <Contact s={s} />
          <Official s={s} />
        </div>
      </div>

      <div className="container">
        <Features s={s} />
        <div className="rk2-footer__payments" aria-label={t('blocks.rukn.footer_payments', 'Payment methods')}>
          <SallaPayments />
        </div>
      </div>

      <div className="rk2-footer__end">
        {flag(s.footer_skyline, true) && <Skyline />}
        <div className="rk2-footer__bottom">
          <Copyright />
        </div>
      </div>
      <HookSlot name="footer:end" />
    </footer>
  );
}

/**
 * The Rukn footer on every page but the home page: the store's important links
 * (policies, terms, about…, from the same source as the full footer) in one
 * slim row and the copyright, so the legal pages stay one tap away without the
 * full marketing footer on each page. Keeps Salla's footer hook slots.
 */
export function RuknFooterCompact() {
  const { theme } = useTwilight();
  const { t } = useTranslation();
  const s = (theme?.settings ?? {}) as FooterSettings;
  const links = useFooterLinks(s);

  return (
    <footer className="rk2-footer rk2-footer--compact" data-testid="rukn-footer-compact" suppressHydrationWarning>
      <HookSlot name="footer:start" />
      <div className="container rk2-footer__compact">
        {links.length > 0 && (
          <nav aria-label={t('blocks.footer.important_links', 'Important links')}>
            <ul className="rk2-footer__compact-links">
              {links.map((link) => (
                <li key={`${link.url}-${link.title}`}>
                  <Link to={link.url} className="rk2-footer__compact-link">
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <Copyright />
      </div>
      <HookSlot name="footer:end" />
    </footer>
  );
}
