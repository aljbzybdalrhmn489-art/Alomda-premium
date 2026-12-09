import { Suspense, useState, type ReactNode } from 'react';
import { Pulse } from '@salla.sa/twilight-components-react/skeletons';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useUser } from '@salla.sa/twilight-theme-engine/hooks/useUser';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { BottomSheet } from '../common';
import { LINE_ICONS as ICON, LineIcon as Icon } from '../common/LineIcon';
import { Footer } from '../layout/Footer';
import { ContactsList, hasContacts } from '../layout/MobileAccountSheet';
import { useAccountSummary } from '../../hooks/useAccountSummary';
import { countLabel } from '../../lib/accountCounts';
import { deliveryPickerEnabled, openDeliveryPicker } from '../../lib/delivery';
import { openStoreSwitcher } from '../../lib/storeSwitchers';

/** Salla's generic avatar (a customer who never set a photo): drawn as our own icon instead. */
const isPlaceholderAvatar = (url: string | undefined) => !url || /images\/avatar\.(png|svg)/.test(url);

type RowAction = { to: string } | { onClick: () => void };

interface Row {
  key: string;
  icon: string;
  label: string;
  value?: string;
  danger?: boolean;
  action: RowAction;
}

function MenuRow({ row }: { row: Row }) {
  const body = (
    <>
      <span className="rk2-acc-row__icon">
        <Icon d={ICON[row.icon as keyof typeof ICON] ?? ICON.info} />
      </span>
      <span className="rk2-acc-row__label">{row.label}</span>
      {row.value && <span className="rk2-acc-row__value">{row.value}</span>}
      <Icon d={ICON.chevron} className="rk2-acc-row__chevron" />
    </>
  );
  const cls = `rk2-acc-row${row.danger ? ' is-danger' : ''}`;
  return (
    <li>
      {'to' in row.action ? (
        <Link to={row.action.to} className={cls} data-testid={`account-row-${row.key}`}>
          {body}
        </Link>
      ) : (
        <button type="button" className={cls} onClick={row.action.onClick} data-testid={`account-row-${row.key}`}>
          {body}
        </button>
      )}
    </li>
  );
}

function StatCard({
  to,
  icon,
  label,
  value,
  loading,
  testId,
}: {
  to: string;
  icon: string;
  label: string;
  value: ReactNode;
  loading: boolean;
  testId: string;
}) {
  return (
    <Link to={to} className="rk2-acc-stat" data-testid={testId}>
      <span className="rk2-acc-stat__icon">
        <Icon d={ICON[icon as keyof typeof ICON]} />
      </span>
      <span className="rk2-acc-stat__label">{label}</span>
      <span className="rk2-acc-stat__value">
        {loading ? <Pulse className="h-4 w-10 rounded-full" /> : value}
      </span>
    </Link>
  );
}

/** A guest on this page: a short prompt and Salla's own login. */
function GuestCard() {
  const { t } = useTranslation();
  return (
    <section className="rk2-acc-welcome rk2-acc-guest">
      <span className="rk2-acc-avatar" aria-hidden="true">
        <Icon d={ICON.user} />
      </span>
      <div className="rk2-acc-welcome__text">
        <p className="rk2-acc-welcome__hello">{t('blocks.rukn.account_welcome', 'Welcome')}</p>
        <h2 className="rk2-acc-welcome__name">{t('blocks.header.login_to_your_account', 'Log in to your store account')}</h2>
        <button
          type="button"
          className="rk2-acc-login"
          data-testid="account-home-login"
          onClick={() => window.salla?.event?.dispatch('login::open')}
        >
          <Icon d={ICON.login} />
          {t('blocks.header.login', 'Login')}
        </button>
      </div>
    </section>
  );
}

/**
 * "My account" home (`/account/home`, `app/routes/account.home.tsx`), inside
 * the engine's account layout. Everything shown is the customer's own, read
 * from Salla:
 * - a welcome card: name, mobile and photo from the customer's profile;
 * - orders, wallet and wishlist cards (`useAccountSummary`), each opening
 *   Salla's own page; the wallet card only where the store has wallets;
 * - the account links, each to the real page or Salla component: profile,
 *   addresses (Salla's delivery picker, when the store has it), language and
 *   currency (Salla's switcher, when the store offers them), customer service
 *   (the store's contacts), about the store (the footer's widgets), settings
 *   (when the store uses Salla accounts), notifications, loyalty points (when
 *   on), and logout (`salla.auth.logout()`, as Salla's own user menu).
 * A guest sees a login prompt that opens Salla's login.
 * Styling: `06-brand/rukn-account.scss`.
 */
export function RuknAccountHome() {
  const { t, languageName } = useTranslation();
  const { store, currency } = useTwilight();
  const { isLoggedIn, data: user } = useUser();
  const { format: money } = useMoney();
  const { format: number } = useNumber();
  const summary = useAccountSummary(isLoggedIn);
  const [sheet, setSheet] = useState<'support' | 'about' | null>(null);

  if (!isLoggedIn) {
    return (
      <div className="rk2-acc">
        <GuestCard />
      </div>
    );
  }

  const features = ((store as { features?: unknown } | null)?.features ?? []) as string[];
  const settings = store?.settings;
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
  const contacts = hasContacts(store?.contacts);

  const rows: (Row | false)[] = [
    { key: 'profile', icon: 'user', label: t('blocks.rukn.account_profile', 'My details'), action: { to: '/account/profile' } },
    deliveryPickerEnabled(store as Parameters<typeof deliveryPickerEnabled>[0]) && {
      key: 'addresses',
      icon: 'pin',
      label: t('blocks.rukn.account_addresses', 'My addresses'),
      action: { onClick: openDeliveryPicker },
    },
    !!settings?.is_multilingual && {
      key: 'language',
      icon: 'globe',
      label: t('blocks.rukn.account_language', 'Language'),
      value: languageName,
      action: { onClick: () => openStoreSwitcher('language') },
    },
    !!settings?.currencies_enabled && {
      key: 'currency',
      icon: 'coins',
      label: t('blocks.header.change_currency', 'Change currency'),
      value: currency?.code,
      action: { onClick: () => openStoreSwitcher('currency') },
    },
    contacts && {
      key: 'support',
      icon: 'headset',
      label: t('blocks.rukn.account_support', 'Customer service'),
      action: { onClick: () => setSheet('support') },
    },
    {
      key: 'about',
      icon: 'info',
      label: t('blocks.rukn.account_about', 'About the store'),
      action: { onClick: () => setSheet('about') },
    },
    features.includes('salla-account') && {
      key: 'settings',
      icon: 'gear',
      label: t('blocks.rukn.account_settings', 'Settings'),
      action: { to: '/account/settings' },
    },
    {
      key: 'notifications',
      icon: 'bell',
      label: t('blocks.rukn.account_notifications', 'Notifications'),
      action: { to: '/account/notifications' },
    },
    features.includes('loyalty-system') && {
      key: 'loyalty',
      icon: 'gift',
      label: t('blocks.rukn.account_loyalty', 'Loyalty points'),
      action: { to: '/loyalty' },
    },
    {
      key: 'logout',
      icon: 'logout',
      label: t('blocks.header.logout', 'Logout'),
      danger: true,
      // Salla's own logout, as its user menu does: the SDK ends the session and sends the browser to `/logout`.
      action: { onClick: () => (window.salla?.auth as { logout?: (from?: string) => void } | undefined)?.logout?.('rukn-account-home') },
    },
  ];

  const orders = summary.orders;
  const favourites = summary.favourites;
  const balance = summary.balance;

  return (
    <div className="rk2-acc">
      <section className="rk2-acc-welcome" data-testid="account-home-welcome">
        <span className="rk2-acc-avatar">
          {isPlaceholderAvatar(user?.avatar) ? (
            <Icon d={ICON.user} />
          ) : (
            <img src={user?.avatar} alt="" width={88} height={88} />
          )}
        </span>
        <div className="rk2-acc-welcome__text">
          <p className="rk2-acc-welcome__hello">{t('blocks.rukn.account_welcome', 'Welcome')}</p>
          {name ? (
            <h2 className="rk2-acc-welcome__name">{name}</h2>
          ) : (
            <Pulse className="h-6 w-36 rounded-full" />
          )}
          {user?.mobile && (
            <p className="rk2-acc-welcome__mobile">
              <bdi dir="ltr">{user.mobile}</bdi>
            </p>
          )}
        </div>
      </section>

      <div className={`rk2-acc-stats${summary.walletShown ? '' : ' is-two'}`}>
        <StatCard
          to="/account/orders"
          icon="box"
          label={t('blocks.rukn.account_orders', 'My orders')}
          loading={orders.isPending}
          value={orders.data ? countLabel(orders.data, (n) => number(n)) : null}
          testId="account-stat-orders"
        />
        {summary.walletShown && (
          <StatCard
            to="/account/wallet"
            icon="wallet"
            label={t('blocks.rukn.account_wallet', 'My balance')}
            loading={balance.isPending}
            value={balance.data !== undefined ? money(balance.data) : null}
            testId="account-stat-wallet"
          />
        )}
        <StatCard
          to="/account/wishlist"
          icon="heart"
          label={t('blocks.rukn.account_wishlist', 'My wishlist')}
          loading={favourites.isPending}
          value={favourites.data ? countLabel(favourites.data, (n) => number(n)) : null}
          testId="account-stat-wishlist"
        />
      </div>

      <nav className="rk2-acc-menu" aria-label={t('common.titles.my_account', 'My Account')}>
        <ul>
          {rows.filter((r): r is Row => !!r).map((row) => (
            <MenuRow key={row.key} row={row} />
          ))}
        </ul>
      </nav>

      <BottomSheet
        open={sheet === 'support'}
        onClose={() => setSheet(null)}
        title={t('blocks.rukn.account_support', 'Customer service')}
        className="account-sheet rk2-acc-sheet"
      >
        <ContactsList />
      </BottomSheet>
      <BottomSheet
        open={sheet === 'about'}
        onClose={() => setSheet(null)}
        title={t('blocks.rukn.account_about', 'About the store')}
        className="account-sheet rk2-acc-sheet"
      >
        <Suspense fallback={null}>
          <Footer inSheet />
        </Suspense>
      </BottomSheet>
    </div>
  );
}
