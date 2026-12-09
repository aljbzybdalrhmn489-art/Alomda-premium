import type { Product } from '@salla.sa/twilight-theme-engine/types';

/**
 * Shown for a product with no photo yet: a quiet picture mark on a soft ground,
 * drawn here as an inline SVG so it ships with the theme. It used to be the Raed
 * Twig theme's file on Salla's CDN, pinned to that theme's version folder (a
 * third-party path that can go away); `cdn('/images/placeholder.png')` is no
 * substitute, it answers 404. The engine `Image` leaves a `data:` URL as it is
 * (it only rewrites Salla CDN hosts).
 */
const PLACEHOLDER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' +
  '<rect width="300" height="300" fill="#f6f3f5"/>' +
  '<g fill="none" stroke="#cbbfc8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">' +
  '<rect x="100" y="110" width="100" height="80" rx="10"/>' +
  '<circle cx="128" cy="135" r="9"/>' +
  '<path d="M104 182l30-30 22 22 14-14 28 26"/>' +
  '</g></svg>';

export const PRODUCT_IMAGE_PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(PLACEHOLDER_SVG)}`;

/**
 * The product with a photo to show, picked as the Twig card does: its image, its
 * thumbnail, then the placeholder. `isPlaceholder` says the last one was used.
 */
export function withImageFallback<T extends Pick<Product, 'image'> & { thumbnail?: string | null }>(
  product: T
): { product: T; isPlaceholder: boolean } {
  if (product.image?.url) return { product, isPlaceholder: false };
  const url = product.thumbnail || PRODUCT_IMAGE_PLACEHOLDER;
  return {
    product: { ...product, image: { ...product.image, url } },
    isPlaceholder: !product.thumbnail,
  };
}
