import { useQuery } from '@tanstack/react-query';
import { order } from '@salla.sa/twilight-theme-engine/api/order';
import { wallet } from '@salla.sa/twilight-theme-engine/api/wallet';
import { product } from '@salla.sa/twilight-theme-engine/api/product';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { countPages, nextListPosition, walletAvailable, type PagedCount } from '../lib/accountCounts';

const STALE = 60_000;

/**
 * The three numbers of the "My account" home, each from Salla and only for a
 * signed-in customer (`enabled`): orders and wishlist counted from their
 * lists, the wallet balance from the wallet API, and the wallet only when
 * the store gives customers one (otherwise `walletShown` is false and no
 * card is drawn). A failed read leaves its card without a number.
 */
export function useAccountSummary(enabled: boolean) {
  const { store } = useTwilight();
  const canWallet = walletAvailable(
    (store as { features?: unknown } | null)?.features,
    typeof window === 'undefined' ? undefined : (window as Window & { can_access_wallet?: boolean }).can_access_wallet
  );

  const orders = useQuery<PagedCount>({
    queryKey: ['account-home', 'orders-count'],
    enabled,
    staleTime: STALE,
    queryFn: () =>
      countPages<string>(async (cursor) => {
        const res = await order.list(cursor ? { cursor } : {});
        return { items: res.data ?? [], next: res.cursor?.next ?? null };
      }),
  });

  const favourites = useQuery<PagedCount>({
    queryKey: ['account-home', 'wishlist-count'],
    enabled,
    staleTime: STALE,
    queryFn: () =>
      // The wishlist is the products list with `source: 'wishlist'` (what `wishlist.list` reads).
      countPages<{ page: number } | { cursor: string }>(async (at) => {
        const res = await product.list({ source: 'wishlist', perPage: 30, ...(at ?? { page: 1 }) });
        return { items: res.items ?? [], next: nextListPosition(res.next as string | null) };
      }),
  });

  const balance = useQuery<number>({
    queryKey: ['account-home', 'wallet-balance'],
    enabled: enabled && canWallet,
    staleTime: STALE,
    queryFn: async () => Number((await wallet.list({ perPage: 1 })).balance) || 0,
  });

  return { orders, favourites, balance, walletShown: canWallet };
}
