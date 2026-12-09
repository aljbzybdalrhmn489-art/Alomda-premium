import { memo } from 'react';
import { enabled, rowValue, rows } from './fields';
import { RuknPromoBanner, type RuknPromoBannerProps } from './RuknPromoBanner';

/** The keys each campaign row carries (`campaigns.<key>` in the editor). */
const KEYS = [
  'image',
  'mobile_image',
  'eyebrow',
  'title',
  'subtitle',
  'button_text',
  'button_url',
  'tone',
  'products_source',
  'category',
  'chosen_products',
  'products_title',
  'limit',
  'overlap',
] as const;

/**
 * The editor's campaign rows as `rukn-promo-banner` data, switched-off rows
 * dropped, in the merchant's order. Exported for tests.
 */
export function campaignRows(value: unknown): RuknPromoBannerProps['data'][] {
  return rows(value)
    .filter((row) => enabled(rowValue(row, 'campaigns', 'enabled')))
    .map((row) => {
      const v = Object.fromEntries(KEYS.map((k) => [k, rowValue(row, 'campaigns', k)]));
      return {
        image: v.image as string | undefined,
        mobile_image: v.mobile_image as string | undefined,
        eyebrow: v.eyebrow as string | undefined,
        title: v.title as string | undefined,
        subtitle: v.subtitle as string | undefined,
        button_text: v.button_text as string | undefined,
        button_url: v.button_url,
        style: v.tone,
        products_source: v.products_source,
        products_category: v.category,
        products: v.chosen_products,
        products_title: v.products_title as string | undefined,
        products_limit: v.limit as number | string | undefined,
        products_overlap: v.overlap,
      };
    });
}

export interface RuknCampaignsProps {
  data: { enabled?: unknown; campaigns?: unknown; position?: number; [key: string]: unknown };
}

/**
 * `rukn-campaigns` home block — a list of campaigns in one section: the
 * merchant adds, edits, reorders, hides and deletes campaigns inside its
 * `campaigns` collection (the field type Salla documents for home blocks, the
 * same pattern as the starter's `featured-products` tabs), so several
 * campaigns never depend on placing the same block twice. Each row is a full
 * campaign — panel and, if chosen, a row of real Salla products — drawn by
 * {@link RuknPromoBanner}. Styling: `06-brand/rukn-home.scss`.
 */
export const RuknCampaigns = memo(function RuknCampaigns({ data }: RuknCampaignsProps) {
  if (!enabled(data.enabled)) return null;
  const campaigns = campaignRows(data.campaigns);
  if (!campaigns.length) return null;
  return (
    <div className="rk2-campaigns">
      {campaigns.map((campaign, i) => (
        <RuknPromoBanner key={i} data={{ ...campaign, position: data.position }} />
      ))}
    </div>
  );
});
