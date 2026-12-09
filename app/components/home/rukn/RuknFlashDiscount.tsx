import { memo, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { product } from '@salla.sa/twilight-theme-engine/api/product';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { SallaCountDown } from '@salla.sa/twilight-components-react/count-down';
import { ScrollCarousel } from '../../common';
import { ProductCard } from '../../product';
import { DiscountBadge } from '../../product/DiscountBadge';
import { endingSoon, toCountDownDate } from '../../../lib/flashDiscount';
import { blockLimit } from '../../../lib/blockLimit';
import { enabled, flag, linkUrl, text } from './fields';
import { RuknHeading } from './RuknHeading';

/** How many sale products are scanned for an end date: one request, no paging. */
const SCAN = 30;

export interface RuknFlashDiscountProps {
  data: {
    enabled?: unknown;
    title?: string;
    window_days?: number | string;
    limit?: number | string;
    show_countdown?: unknown;
    display_all_url?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/** "Ends 10 Dec, 6:30 pm" in the page language, on Saudi time (same on server and client). */
function useEndLabel() {
  const { locale } = useTranslation();
  const format = new Intl.DateTimeFormat(locale || 'ar', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Riyadh',
  });
  return (ms: number) => format.format(ms);
}

/**
 * `rukn-flash-discount` home block — discounts that end soon. The products
 * are the store's real sale products (`offers` source); only those whose
 * discount has a real end date in Salla (`discount_ends`), still ahead and
 * within the merchant's window, are shown, soonest first, each with its end
 * time, under a countdown to the first one to end (`salla-count-down`). No end
 * dates, no block: nothing is invented. Styling: `06-brand/rukn-home.scss`
 * (`.rk2-flash`).
 */
export const RuknFlashDiscount = memo(function RuknFlashDiscount({ data }: RuknFlashDiscountProps) {
  const { t } = useTranslation();
  const endLabel = useEndLabel();
  const on = enabled(data.enabled);
  const { data: result, isSuccess } = useQuery({
    ...product.queries.list({ source: 'offers', perPage: SCAN }),
    enabled: on,
  });
  // "Now" is read after hydration: the server and the first client paint agree
  // (nothing shown), then the real window applies.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  if (!on || !isSuccess || now === null) return null;
  const deals = endingSoon(result?.items ?? [], Number(data.window_days) || 7, now).slice(
    0,
    blockLimit(data.limit) ?? 8
  );
  if (!deals.length) return null;

  const soonest = deals[0].endsAt;
  return (
    <div className="rk2-flash">
      <div className="container">
        <div className="rk2-flash__panel">
          <div className="rk2-flash__head">
            <RuknHeading
              align="start"
              title={text(data.title)}
              viewAllUrl={linkUrl(data.display_all_url)}
            />
            {flag(data.show_countdown, true) && (
              <div className="rk2-flash__countdown">
                <span className="rk2-flash__countdown-label">
                  {t('blocks.rukn.flash_ends_in', 'Ends in')}
                </span>
                <SallaCountDown
                  date={toCountDownDate(soonest)}
                  size="sm"
                  color="light"
                  digits="en"
                  boxed
                  labeled
                />
              </div>
            )}
          </div>
          <ScrollCarousel
            prevLabel={t('blocks.home.reviews_prev', 'Previous')}
            nextLabel={t('blocks.home.reviews_next', 'Next')}
          >
            {deals.map(({ product: item, endsAt }) => (
              <div key={item.id} className="s-products-carousel__slide rk2-flash__slide">
                <DiscountBadge product={item} />
                <ProductCard product={item} layout="vertical" />
                <p className="rk2-flash__ends">
                  <i className="sicon-time" aria-hidden="true" />
                  {t('blocks.rukn.flash_ends_at', 'Ends')} {endLabel(endsAt)}
                </p>
              </div>
            ))}
          </ScrollCarousel>
        </div>
      </div>
    </div>
  );
});
