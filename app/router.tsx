import { lazy } from 'react';
import { createRouter } from '@salla.sa/twilight-theme-engine/tanstack';
import { registry } from '@salla.sa/twilight-theme-engine';
import {
  registerHomeComponents,
  registerHomeComponentConfig,
  DefaultHomeComponents,
} from '@salla.sa/twilight-theme-engine/routes/home';
import { SliderSkeleton } from '@salla.sa/twilight-components-react';
import { routeTree } from './routeTree.gen';
import {
  Brands,
  CustomTestimonials,
  EnhancedSlider,
  FeaturedProducts,
  featuredProductsConfig,
  FixedProducts,
  LatestProducts,
  MainLinks,
  PhotosSlider,
  ProductsSlider,
  SliderProductsWithHeader,
  EnhancedSquareBanners,
  LuxuryHero,
  LuxuryCategories,
  LuxuryProducts,
  LuxuryFeatures,
  LuxuryStory,
  LuxuryBrands,
  RuknWelcome,
} from './components/home';
import { Blog } from './components/home/Blog';
import {
  RuknCategories,
  RuknFeatures,
  RuknFlashDiscount,
  RuknHero,
  RuknOffers,
  RuknPromoBanner,
  RuknPromoCards,
  RuknCampaigns,
  RuknSearch,
} from './components/home/rukn';
import {
  FeaturedProductsSpecialOffer,
  FeaturedProductsWithSpecialProduct,
} from './components/home/FeaturedProducts';
import { PhotosSliderWithText } from './components/home/PhotosSliderWithText';
import { registerThemeHooks } from './hooks';
import { ProductListSkeleton } from './components/product/ProductListSkeleton';

const ProductListPage = lazy(() =>
  import('./components/product/ProductListPage').then((m) => ({ default: m.ProductListPage }))
);

// Register theme-level hooks (AddProductToast, DigitalFilesSettings, etc.)
registerThemeHooks();

registry.register('product:list-page', ProductListPage);
registry.register('product:list-skeleton', ProductListSkeleton);

registerHomeComponents({
  ...DefaultHomeComponents,
  brands: Brands,
  'enhanced-slider': EnhancedSlider,
  'custom-testimonials': CustomTestimonials,
  'main-links': MainLinks,
  'square-links': MainLinks,
  // Replaces the engine Swiper with the theme's scroll carousel (home block +
  // the product page's "similar products" `best-offers-<n>-slider`).
  'products-slider': ProductsSlider,
  // Replaces the engine Swiper with the theme's scroll carousel — same
  // progress bar + arrows as testimonials/products, cards instead of a thin
  // full-width banner strip.
  'photos-slider': PhotosSlider,
  'photos-slider-with-text': PhotosSliderWithText,
  // The renderer checks `home:featured-products:<view_style>` before the bare
  // key (theme-engine `HomePageRenderer.getComponentByPath`), and
  // `...DefaultHomeComponents` above still has the engine's own component
  // registered under the three literal `styleN` variants — leaving those out
  // here would mean only view_style-less / unrecognised blocks ever reach
  // this component, and every `style1`/`style2`/`style3` block keeps
  // rendering the broken engine variants this fork exists to replace.
  'featured-products': FeaturedProducts,
  'featured-products:style1': FeaturedProducts,
  'featured-products:style2': FeaturedProducts,
  'featured-products:style3': FeaturedProducts,
  // The block's other two layouts, each its own block.
  'featured-products-special-offer': FeaturedProductsSpecialOffer,
  'featured-products-special-product': FeaturedProductsWithSpecialProduct,
  // Fork of the engine block so its grid renders the theme's ProductCard wrapper.
  'fixed-products': FixedProducts,
  // Fork of the engine's no-blocks fallback, for the same reason.
  'latest-products': LatestProducts,
  'slider-products-with-header': SliderProductsWithHeader,
  'enhanced-square-banners': EnhancedSquareBanners,
  blog: Blog,
  // Rukn Rawai Al Khaleej luxury blocks (declared in twilight.json).
  'luxury-hero': LuxuryHero,
  'luxury-categories': LuxuryCategories,
  'luxury-products': LuxuryProducts,
  'luxury-features': LuxuryFeatures,
  'luxury-story': LuxuryStory,
  'luxury-brands': LuxuryBrands,
  // Welcome screen (emblem, product stage, shop / login / sign-up). Opt-in block.
  'rukn-welcome': RuknWelcome,
  // Rukn home page (reference design): hero slides, service strip, the store's
  // real Salla categories, a promo banner and a row of real discounted products.
  'rukn-hero': RuknHero,
  'rukn-features': RuknFeatures,
  'rukn-categories': RuknCategories,
  'rukn-promo-banner': RuknPromoBanner,
  'rukn-offers': RuknOffers,
  // Ad cards side by side, ending-soon discounts (real `discount_ends` only), search field.
  'rukn-promo-cards': RuknPromoCards,
  // A list of campaigns (panel + real products each) in one block.
  'rukn-campaigns': RuknCampaigns,
  'rukn-flash-discount': RuknFlashDiscount,
  'rukn-search': RuknSearch,
});

// Wrapper `<section>` classes for `featured-products` — the engine only styles
// the literal `styleN` values; this covers the semantic `view_style`s too.
// `custom-testimonials` gets `s-block--full-bg` so the gray band runs edge-to-edge.
// Rukn blocks reserve their own `height` with an empty placeholder: with none,
// the engine draws its products-slider skeleton (~512px tall, over the reserve),
// and each block snapped from 512px to its real height as it mounted (CLS).
const RESERVE_ONLY = <></>;

registerHomeComponentConfig({
  // The brands strip mounts with the page: its height (shorter than the 400px
  // default reservation) settles while it is still below the fold, instead of
  // pulling the blocks under it up as it scrolls in (CLS). The grid keeps the default.
  brands: {
    renderOnMount: (data) => {
      const d = data.display as unknown;
      const v = Array.isArray(d) ? d[0] : d;
      return (v && typeof v === 'object' ? (v as { value?: unknown }).value : v) === 'strip';
    },
  },
  // Rukn home blocks: reserve roughly their loaded height so lazy placements don't jump.
  'rukn-hero': {
    className: 's-block s-block--rukn-hero',
    height: 'clamp(150px, 36vw, 460px)',
    placeholder: RESERVE_ONLY,
  },
  'rukn-features': {
    className: 's-block s-block--rukn-features',
    height: '120px',
    placeholder: RESERVE_ONLY,
  },
  'rukn-categories': {
    className: 's-block s-block--rukn-categories',
    height: 'clamp(128px, 11vw, 160px)',
    placeholder: RESERVE_ONLY,
  },
  'rukn-campaigns': {
    className: 's-block s-block--rukn-campaigns',
    height: 'clamp(420px, 40vw, 620px)',
    placeholder: RESERVE_ONLY,
  },
  'rukn-promo-banner': {
    className: 's-block s-block--rukn-promo',
    height: 'clamp(170px, 24vw, 300px)',
    placeholder: RESERVE_ONLY,
  },
  'rukn-offers': {
    className: 's-block s-block--rukn-offers',
    // per breakpoint, measured: `--rk2-offers-reserve` in `06-brand/rukn-home.scss`
    height: 'var(--rk2-offers-reserve, 460px)',
    placeholder: RESERVE_ONLY,
  },
  'rukn-promo-cards': {
    className: 's-block s-block--rukn-promo-cards',
    height: 'clamp(170px, 20vw, 260px)',
    placeholder: RESERVE_ONLY,
  },
  // Usually empty (no store discount has an end date): reserve nothing, so it never leaves a gap.
  'rukn-flash-discount': {
    className: 's-block s-block--rukn-flash',
    height: '0px',
    placeholder: RESERVE_ONLY,
  },
  'rukn-search': {
    className: 's-block s-block--rukn-search',
    // the search field and the quick links row, as drawn (100px at every width);
    // the optional wide delivery button only adds to it on desktop
    height: '100px',
    placeholder: RESERVE_ONLY,
  },
  'rukn-welcome': {
    className: 's-block s-block--rukn-welcome',
    height: 'clamp(820px, 100svh, 980px)',
  },
  // Luxury blocks: reserve roughly their loaded height so lazy placements don't jump.
  'luxury-hero': {
    className: 's-block s-block--luxury-hero',
    height: 'clamp(560px, 62vw, 760px)',
  },
  'luxury-categories': {
    className: 's-block s-block--luxury-categories',
    height: 'clamp(320px, 34vw, 520px)',
  },
  'luxury-products': {
    className: 's-block s-block--luxury-products',
    height: 'clamp(460px, 40vw, 620px)',
  },
  'luxury-features': { className: 's-block s-block--luxury-features', height: '96px' },
  'luxury-story': {
    className: 's-block s-block--luxury-story',
    height: 'clamp(560px, 48vw, 640px)',
  },
  'luxury-brands': { className: 's-block s-block--luxury-brands', height: '260px' },
  'featured-products': featuredProductsConfig,
  'featured-products-special-offer': featuredProductsConfig,
  'featured-products-special-product': featuredProductsConfig,
  // Gray band edge to edge; the height is a card plus the heading and controls.
  blog: {
    className: 's-block s-block--blog s-block--full-bg',
    height: 'clamp(480px, 45vw, 660px)',
  },
  'custom-testimonials': {
    className: 's-block s-block--custom-testimonials s-block--full-bg',
  },
  // Lazy placements (blocks 4+): reserve the loaded blocks' height and show the
  // same SliderSkeleton the SSR path shows (sized in home-blocks.scss), not the
  // engine's 400px/200px defaults with mismatched skeletons (CLS on scroll-in).
  'enhanced-slider': {
    height: 'calc(100vw / 2.4)', // the 12:5 slide ratio
    placeholder: <SliderSkeleton />,
    // The boxed variant (`in_container`) is capped at the container width, so
    // its skeleton must be too (home-blocks.scss) or the reservation oversizes.
    className: (data) =>
      `s-block s-block--enhanced-slider${data.in_container ? ' s-block--enhanced-slider-boxed' : ''}`,
  },
  'main-links': {
    height: '112px',
    placeholder: <SliderSkeleton />,
    // Keeps the engine entry's merge classes; theme config replaces, not merges.
    className: (data) => {
      const mergeWithTop = data.merge_links_with_top_component;
      return [
        's-block',
        's-block--main-links',
        mergeWithTop && data.position ? 'merge-with-top-component' : '',
        !data.title && mergeWithTop ? 'merged-has-no-title' : '',
      ]
        .filter(Boolean)
        .join(' ');
    },
  },
  'square-links': {
    height: '144px', // .slide--cat-entry h-36 cards (square-links keeps the card look)
    placeholder: <SliderSkeleton />,
  },
  // The centred banner (--stage-w in home-blocks.scss, at the usual 1.7 shape)
  // plus its pager, so the real content doesn't shift the page on load.
  'photos-slider': {
    height: 'calc(min(1260px, 100vw - 3rem, max(18rem, (100vh - 14rem) * 1.7)) / 1.7 + 3.25rem)',
    placeholder: <SliderSkeleton />,
    className: (data) =>
      `s-block s-block--photos-slider${data.is_repeated ? ' repeated-block' : ''}`,
  },
  'photos-slider-with-text': {
    height: 'clamp(300px, 36vw, 470px)', // a card plus the controls row
    placeholder: <SliderSkeleton />,
    className: (data) =>
      `s-block s-block--photos-slider-with-text${data.in_container ? ' s-block--photos-slider-with-text-boxed' : ''}`,
  },
});

// Singleton for client-side (preserves QueryClient cache across navigations)
// SSR creates fresh instances per request via getRouter()
let clientRouter: ReturnType<typeof createRouter> | null = null;

// TanStack Start expects getRouter() for SSR compatibility
export function getRouter() {
  // On client: reuse existing router to preserve QueryClient cache
  if (typeof window !== 'undefined' && clientRouter) {
    return clientRouter;
  }

  // On SSR or first client load: create new router
  const router = createRouter(routeTree);

  // Cache for client-side
  if (typeof window !== 'undefined') {
    clientRouter = router;
  }

  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
