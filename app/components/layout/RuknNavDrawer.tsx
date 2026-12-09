import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SallaSocial } from '@salla.sa/twilight-components-react/social';
import { Image, Link } from '@salla.sa/twilight-theme-engine/common';
import { useUser } from '@salla.sa/twilight-theme-engine/hooks/useUser';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { CloseIcon } from '../icons';
import { LINE_ICONS, LineIcon, type LineIconName } from '../common/LineIcon';
import { ContactsList, hasContacts } from './MobileAccountSheet';
import { NavFooter, useDrawerTransition } from './HeaderNav';
import { useFooterLinks, type FooterLink, type FooterSettings } from './RuknFooter';
import { useCloseOnDesktop } from '../../hooks/useCloseOnDesktop';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { useWordmark } from '../../hooks/useWordmark';

interface RuknNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** Nothing to subscribe to: `document.body` only ever differs between server and client. */
const subscribeNothing = () => () => {};

/** Salla's generic avatar (a customer who never set a photo): drawn as our own icon instead. */
const isPlaceholderAvatar = (url: string | undefined) =>
  !url || /images\/avatar\.(png|svg)/.test(url);

/** Close the drawer, then Salla's own login modal over the page. */
function openLogin(onClose: () => void) {
  onClose();
  window.salla?.event?.dispatch('login::open');
}

/** Important-link kinds (as the footer files them) that are store policies. */
const POLICY_KINDS = new Set(['privacy', 'returns', 'shipping', 'terms', 'usage']);

/**
 * The store's important links, as the footer reads them, picked for the drawer:
 * the FAQ page (the first link filed as `faq`, by the merchant's pick or its
 * title) and the store policies (privacy, returns, shipping, terms, usage).
 * Other pages (about, blog, contact…) stay in the footer only. Exported for tests.
 */
export function splitImportantLinks(links: FooterLink[]): {
  faq?: FooterLink;
  policies: FooterLink[];
} {
  return {
    faq: links.find((link) => link.icon === 'faq'),
    policies: links.filter((link) => POLICY_KINDS.has(link.icon)),
  };
}

function RowBody({ icon, label, end }: { icon: LineIconName; label: string; end?: ReactNode }) {
  return (
    <>
      <span className="rk2-drawer-row__icon">
        <LineIcon d={LINE_ICONS[icon]} />
      </span>
      <span className="rk2-drawer-row__label">{label}</span>
      {end ?? <LineIcon d={LINE_ICONS.chevron} className="rk2-drawer-row__chevron" />}
    </>
  );
}

/** A row that opens a short list in place (contacts, policies). */
function ExpandRow({
  id,
  icon,
  label,
  children,
}: {
  id: string;
  icon: LineIconName;
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <li className={`rk2-drawer__expand${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="rk2-drawer-row"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid={`rk2-drawer-row-${id}`}
        onClick={() => setOpen((v) => !v)}
      >
        <RowBody
          icon={icon}
          label={label}
          end={<LineIcon d={LINE_ICONS.chevron} className="rk2-drawer-row__chevron is-toggle" />}
        />
      </button>
      <div id={panelId} className="rk2-drawer__panel" hidden={!open}>
        {children}
      </div>
    </li>
  );
}

/** Logo or typographic wordmark, as the header bar shows it. */
function DrawerBrand({ onClose }: { onClose: () => void }) {
  const { store } = useTwilight();
  const wordmark = useWordmark();
  return (
    <Link to="/" className="rk2-drawer__brand" onClick={onClose}>
      {store?.logo && !wordmark.enabled ? (
        <Image src={store.logo} alt="" width={140} height={48} />
      ) : (
        <span className="rk-wordmark" aria-hidden="true">
          {wordmark.emblem && (
            <img className="rk-wordmark__emblem" src={wordmark.emblem} alt="" width={56} height={32} />
          )}
          <span className="rk-wordmark__name">{wordmark.text || store?.name}</span>
          {wordmark.latin && <span className="rk-wordmark__latin">{wordmark.latin}</span>}
          {wordmark.tagline && <span className="rk-wordmark__tagline">{wordmark.tagline}</span>}
        </span>
      )}
      <span className="sr-only">{store?.name || 'Store'}</span>
    </Link>
  );
}

/** Guest: a welcome and Salla's login. Customer: their name, photo and "My account". */
function WelcomeCard({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { isLoggedIn, data: user } = useUser();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();

  return (
    <section className="rk2-drawer__welcome" data-testid="rk2-drawer-welcome">
      <span className="rk2-drawer__avatar" aria-hidden="true">
        {isLoggedIn && !isPlaceholderAvatar(user?.avatar) ? (
          <img src={user?.avatar} alt="" width={72} height={72} />
        ) : (
          <LineIcon d={LINE_ICONS.user} />
        )}
      </span>
      <div className="rk2-drawer__welcome-text">
        <p className="rk2-drawer__hello">{t('blocks.rukn.account_welcome', 'Welcome')}</p>
        {isLoggedIn ? (
          <>
            {name && <p className="rk2-drawer__name">{name}</p>}
            <Link
              to="/account/home"
              className="rk2-drawer__cta"
              data-testid="rk2-drawer-account"
              onClick={onClose}
            >
              <LineIcon d={LINE_ICONS.user} />
              {t('common.titles.my_account', 'My Account')}
            </Link>
          </>
        ) : (
          <>
            <p className="rk2-drawer__lead">
              {t('blocks.rukn.drawer_guest_lead', 'Log in to enjoy the store perks and offers')}
            </p>
            <button
              type="button"
              className="rk2-drawer__cta"
              data-testid="rk2-drawer-login"
              onClick={() => openLogin(onClose)}
            >
              <LineIcon d={LINE_ICONS.login} />
              {t('blocks.header.login', 'Login')}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Rukn phone menu (`header_style: rukn`, below `md`): a side drawer from the
 * start edge with the brand, a welcome card, the store's main pages, the
 * customer's pages, customer service (the store's real contacts), the FAQ page
 * and the store policies (the merchant's important links, as the footer
 * reads them), the store's social accounts and, for a customer, Salla's logout.
 * Nothing here is invented: a row whose data the store doesn't have is left out.
 *
 * Opened by the header's menu button on phones (`Header.tsx`); tablets and
 * desktop keep the store-menu drawer (`HeaderNav`). Closes on X, the backdrop,
 * Escape, any link, and when the viewport widens past phones. The page behind
 * is scroll-locked, focus moves in, Tab stays inside, and returns to the menu
 * button on close. Styling: `06-brand/rukn-drawer.scss`.
 */
export function RuknNavDrawer({ open, onClose }: RuknNavDrawerProps) {
  const { rootRef, mounted, entered } = useDrawerTransition(open);
  useCloseOnDesktop(open, onClose);
  if (!mounted) return null;
  return <RuknNavDrawerPanel rootRef={rootRef} entered={entered} onClose={onClose} />;
}

function RuknNavDrawerPanel({
  rootRef,
  entered,
  onClose,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>;
  entered: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { store, theme } = useTwilight();
  const { isLoggedIn } = useUser();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(panelRef, entered);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const links = useFooterLinks((theme?.settings ?? {}) as FooterSettings);
  const { faq, policies } = splitImportantLinks(links);
  const showContacts = hasContacts(store?.contacts);
  const hasSocial = Object.values(store?.social ?? {}).some(Boolean);

  const portalTarget = useSyncExternalStore(
    subscribeNothing,
    () => document.body,
    () => null
  );
  if (!portalTarget) return null;

  // Pages that need a customer: a guest gets Salla's login instead of a redirect home.
  const customerRow = (key: string, icon: LineIconName, label: string, to: string) => (
    <li key={key}>
      {isLoggedIn ? (
        <Link to={to} className="rk2-drawer-row" data-testid={`rk2-drawer-row-${key}`} onClick={onClose}>
          <RowBody icon={icon} label={label} />
        </Link>
      ) : (
        <button
          type="button"
          className="rk2-drawer-row"
          aria-haspopup="dialog"
          data-testid={`rk2-drawer-row-${key}`}
          onClick={() => openLogin(onClose)}
        >
          <RowBody icon={icon} label={label} />
        </button>
      )}
    </li>
  );

  const pageRow = (key: string, icon: LineIconName, label: string, to: string) => (
    <li key={key}>
      <Link to={to} className="rk2-drawer-row" data-testid={`rk2-drawer-row-${key}`} onClick={onClose}>
        <RowBody icon={icon} label={label} />
      </Link>
    </li>
  );

  const menuLabel = t('blocks.header.main_menu', 'Menu');

  return createPortal(
    <div
      ref={rootRef}
      className={`rk2-drawer-root${entered ? ' is-open' : ''}`}
      data-testid="rk2-drawer"
    >
      <div className="rk2-drawer__backdrop" role="presentation" onClick={onClose} />
      <div
        ref={panelRef}
        className="rk2-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={menuLabel}
        tabIndex={-1}
      >
        <div className="rk2-drawer__head">
          <DrawerBrand onClose={onClose} />
          <button
            type="button"
            className="rk2-drawer__close"
            aria-label={t('blocks.header.close', 'Close')}
            data-testid="rk2-drawer-close"
            onClick={onClose}
          >
            <CloseIcon aria-hidden="true" />
          </button>
        </div>

        <div className="rk2-drawer__body">
          <WelcomeCard onClose={onClose} />

          <nav aria-label={menuLabel}>
            <ul className="rk2-drawer__list">
              {pageRow('home', 'home', t('common.titles.home', 'Home'), '/')}
              {pageRow('categories', 'grid', t('blocks.rukn.drawer_categories', 'Categories'), '/categories')}
              {pageRow('brands', 'tag', t('blocks.rukn.drawer_brands', 'Brands'), '/brands')}
              {pageRow('offers', 'percent', t('blocks.rukn.drawer_offers', 'Offers & discounts'), '/offers')}
            </ul>
            <ul className="rk2-drawer__list">
              {customerRow('orders', 'box', t('blocks.rukn.drawer_orders', 'My orders'), '/account/orders')}
              {customerRow('wishlist', 'heart', t('blocks.rukn.drawer_wishlist', 'Wishlist'), '/account/wishlist')}
              {pageRow('account', 'user', t('common.titles.my_account', 'My Account'), '/account/home')}
            </ul>
            {(showContacts || faq || policies.length > 0) && (
              <ul className="rk2-drawer__list">
                {showContacts && (
                  <ExpandRow id="support" icon="headset" label={t('blocks.rukn.account_support', 'Customer service')}>
                    <ContactsList />
                  </ExpandRow>
                )}
                {faq && pageRow('faq', 'question', t('blocks.rukn.drawer_faq', 'FAQ'), faq.url)}
                {policies.length > 0 && (
                  <ExpandRow id="policies" icon="shield" label={t('blocks.rukn.drawer_policies', 'Store policies')}>
                    <ul className="rk2-drawer__sublist">
                      {policies.map((link) => (
                        <li key={`${link.url}-${link.title}`}>
                          <Link to={link.url} className="rk2-drawer__sublink" onClick={onClose}>
                            {link.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </ExpandRow>
                )}
              </ul>
            )}
          </nav>

          {/* Language, branch and currency, only those the store has (as the
              store-menu drawer and the account sheet show them). */}
          <NavFooter onClose={onClose} entered />

          {hasSocial && (
            <section className="rk2-drawer__social" aria-labelledby="rk2-drawer-social-title">
              <h2 className="rk2-drawer__social-title" id="rk2-drawer-social-title">
                {t('blocks.rukn.drawer_follow', 'Follow us')}
              </h2>
              <SallaSocial className="rk2-drawer__social-icons" />
            </section>
          )}

          {isLoggedIn && (
            <button
              type="button"
              className="rk2-drawer__logout"
              data-testid="rk2-drawer-logout"
              onClick={() => {
                onClose();
                // Salla's own logout, as its user menu does: the SDK ends the session.
                (window.salla?.auth as { logout?: (from?: string) => void } | undefined)?.logout?.(
                  'rukn-nav-drawer'
                );
              }}
            >
              <LineIcon d={LINE_ICONS.logout} />
              {t('blocks.header.logout', 'Logout')}
            </button>
          )}
        </div>
      </div>
    </div>,
    portalTarget
  );
}
