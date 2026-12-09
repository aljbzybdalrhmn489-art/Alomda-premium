import { memo } from 'react';
import { choice, enabled, linkUrl, rowText, rowValue, rows } from './fields';
import { PromoPanel, promoTone, type PromoContent } from './RuknPromoBanner';

export interface RuknPromoCardsProps {
  data: {
    enabled?: unknown;
    cards?: unknown;
    columns?: unknown;
    position?: number;
    [key: string]: unknown;
  };
}

/** The merchant's cards in their order, minus switched-off and empty rows. */
export const readCards = (value: unknown): PromoContent[] =>
  rows(value)
    .filter((row) => enabled(rowValue(row, 'cards', 'enabled')))
    .map((row) => ({
      image: rowText(row, 'cards', 'image'),
      mobileImage: rowText(row, 'cards', 'mobile_image'),
      title: rowText(row, 'cards', 'title'),
      subtitle: rowText(row, 'cards', 'subtitle'),
      buttonText: rowText(row, 'cards', 'button_text'),
      buttonUrl: linkUrl(rowValue(row, 'cards', 'button_url')),
      tone: promoTone(rowValue(row, 'cards', 'tone')),
    }))
    .filter((card) => card.image || card.title);

/**
 * `rukn-promo-cards` home block — one to four ad cards side by side (gifts,
 * skin-care sets, perfume or make-up offers, a season: whatever the merchant
 * makes them). Each card's photos, texts, link and colour come from the theme
 * editor, where cards are added, reordered, removed or switched off. Two per row
 * on phones by default (or one, a setting); all in one row from tablets up.
 * Styling: `06-brand/rukn-home.scss` (`.rk2-promo-cards`).
 */
export const RuknPromoCards = memo(function RuknPromoCards({ data }: RuknPromoCardsProps) {
  const cards = readCards(data.cards);
  if (!enabled(data.enabled) || !cards.length) return null;
  const stacked = choice(data.columns) === '1';

  return (
    <div className="container">
      <ul
        className={`rk2-promo-cards rk2-promo-cards--${cards.length}${stacked ? ' rk2-promo-cards--stacked' : ''}`}
      >
        {cards.map((card, index) => (
          // A settings list whose rows have no id.
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          <li key={index} className="rk2-promo-cards__item">
            <PromoPanel
              content={card}
              className="rk2-promo--card"
              // The photo fills about half its card.
              sizes={`(min-width: 768px) ${Math.round(50 / cards.length)}vw, ${stacked ? 50 : 25}vw`}
            />
          </li>
        ))}
      </ul>
    </div>
  );
});
