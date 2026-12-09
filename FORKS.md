# Engine forks

These theme components are copies of engine components, changed for Raed. The engine does not
update them, so each upgrade of `@salla.sa/twilight-theme-engine` can leave them behind. This file
records where each one came from, so you can see what changed upstream.

**Base** is the engine version in the repo when the fork was last edited. It is the oldest
upstream change the fork might have taken in, not proof that it was synced then.

| Fork (`app/components/…`)     | Engine source (`tailwind/…` in the engine)    | Wired in by                                        | Base   | What the fork changes                                                                                      |
| ----------------------------- | --------------------------------------------- | -------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| `product/ProductPage.tsx`     | `routes/product/ProductPage.tsx`              | `app/routes/$slug.p$id.tsx`                        | 1.0.78 | Renders the forks below and the theme `ProductsSlider`; drops the store-wide testimonials block            |
| `product/ProductDetails.tsx`  | `components/product/ProductDetails.tsx`       | `ProductPage`                                      | 1.0.85 | Flat data-column blocks (no card background, rounding or padding); description YouTube iframes show as a click-to-play thumbnail (`lib/descriptionVideos.ts`); the brand logo is contained through `<Image objectFit>`                                          |
| `product/ProductGallery.tsx`  | `components/product/ProductGallery.tsx`       | `ProductPage`                                      | 1.0.89 | Thumbs use `slidesPerView: 'auto'`; `<SallaMetadata>` renders under the slider; `slider_background_size` reaches `<Image>` as `objectFit` (default `contain`); a 3D slide's `<model-viewer>` carries the photo as an `<img slot="poster">` child, since nothing loads the model-viewer library and the bare element paints blank                           |
| `product/AddToCartForm.tsx`   | `components/product/AddToCartForm.tsx`        | `ProductPage`                                      | 1.0.78 | `flex-col gap-8` form with flat sections; sticky bar keeps `bg-white`; options in the collapsible `common/ProductOptionsPanel.tsx`                                      |
| `product/ProductListPage.tsx` | `routes/product-listing/ProductListPage.tsx`  | `registry` `product:list-page` in `app/router.tsx` | 1.0.149 | Pill toolbar (count, grid/list switch, sort), desktop "hide filters" toggle, preferences in `localStorage`; fetched pages emit `products.fetched` through `lib/productsFetched.ts` (the engine helper is not exported); with `header_style: rukn` a category opens with `categories/RuknCategoryBand.tsx` in place of the breadcrumb and `<h1>`, the list gets `s-catalog--rukn`, and the phone filter button shows a text label; the desktop filters column's `hidden md:block` sits on a wrapper `<div>` (the deferred-hydration skeleton of `SallaFilters` drops its `className`, which showed a 428px placeholder on phones) |
| `cart/CartPage.tsx`           | `routes/cart/CartPage.tsx`                    | `app/routes/cart.tsx`                              | 1.0.78 | Rukn royal cart: `CartHeader` (Rukn look only; `MobilePageTitleBar` steps aside on the cart route), item cards, the `CartSummary` fork, a "removed - undo" note (`salla.cart.addItem`, plain products only), a styled empty state, `RuknOffers` suggestions minus cart products; error state with retry; a 404 cart calls `salla.cart.reset()` and shows empty; the loading `CartSkeleton` sits in `.rk2-cart-loading` (one screen tall on phones, so the footer does not jump) |
| `cart/CartItem.tsx`           | `components/cart/CartItem.tsx`                | `CartPage`                                         | 1.0.64 | Card layout: photo with the native wishlist heart (`useWishlist`), real discount % badge, price pill + struck price, React quantity stepper, soft delete; line total only when it differs; options in `common/ProductOptionsPanel.tsx`; `onDeleted` callback |
| `cart/CartSummary.tsx`        | `components/cart/CartSummary.tsx`             | `CartPage`                                         | 1.0.232 | Same data and calls (free-shipping bar, loyalty, gifting, `useCoupon`, cart totals, tiered offer, every hook slot, `reportValidity` + `salla.cart.submit()`), laid out as a coupon card with checking/applied/error states, a summary card with highlighted total and VAT note, a plain `#cart-submit` button, and a merchant-written trust strip; `onChanged` refetches after a coupon change |
| `page/PageSingle.tsx`         | `routes/page/PageSingle.tsx`                  | `app/routes/$slug.page-$id.tsx`                    | 1.0.78 | `customised` pages render only the `information_page.information_page` hook; the page is keyed by its id, so comments reload between pages                                |
| `home/FixedProducts.tsx`      | `components/home/FixedProducts.tsx`           | `registerHomeComponents` in `app/router.tsx`       | 1.0.47 | Same markup, uses the theme `ProductCard`, shows the block's `limit` products instead of always 4, a store-wide horizontal `product_card_layout` beats `vertical_fixed_products`, which beats the block's `isVertical` (the engine reads `isVertical` first)        |
| `home/LatestProducts.tsx`     | `components/home/LatestProducts.tsx`          | `registerHomeComponents` in `app/router.tsx`       | 1.0.139 | Same markup, uses the theme `ProductCard` (the no-blocks home fallback)                                     |
| `layout/PageAdvertisements.tsx` | `components/layout/PageAdvertisements.tsx` | `layout/Header.tsx` | 1.0.139 | The theme editor preview keeps each ad's pages (the engine shows every ad on every page there); page slug read from the router matches |
| `layout/Footer.tsx` | `components/layout/Footer.tsx` | `layout/ThemeLayout.tsx`, `layout/MobileAccountSheet.tsx` | 1.0.139 | Columns layout: a "Contact us" column (`<salla-contacts>` list) replaces the phone / email row under the description; the "Important links" column hides when the footer menu is empty; the lazy tax-certificate `ImageModal` has its own `<Suspense>`, which `ThemeLayout` needs because it renders the footer outside any boundary. `FooterTax` / `FooterSbc` now live in `layout/FooterOfficial.tsx` (unchanged, shared with the theme's own `layout/RuknFooter.tsx`); with `footer_style: rukn` the fork renders `RuknFooter` in its place on the home page and `RuknFooterCompact` (important links + copyright) on every other page, chosen from the matched route id (`useIsHomeRoute`), outside the account sheet; `RuknAccountHome` also renders it in its "about the store" sheet |

**Taken-over route, not a fork:** `app/routes/brands.tsx` lost its `@auto-generated` marker so the
build keeps it. It still calls the engine's `Brands.loader` / `withHead(Brands)` and renders the
engine's `Brands.Component` unchanged; only with `header_style: rukn` does it render the theme's
`brands/RuknBrandsPage.tsx`, which reads the rest of the pages the way the engine's directory does
(waves of 6 `brand.list(page)` calls) and keeps its `brands:index.items.*` hook slots. On an engine
upgrade, compare the generated `brands.tsx` the engine would write with this file.

## Upgrading the engine

The engine package ships each component's source as `tailwind/<path>.tsx.txt`, under the path in
**Engine source**. For each fork, compare that file between **Base** and the new version and port
what applies:

```bash
for v in 1.0.86 1.0.90; do
  mkdir -p engine-$v && tar -xzf "$(npm pack @salla.sa/twilight-theme-engine@$v --silent)" -C engine-$v
done
diff -u engine-1.0.86/package/tailwind/routes/product/ProductPage.tsx.txt \
  engine-1.0.90/package/tailwind/routes/product/ProductPage.tsx.txt
```

Then set **Base** to the new version. Packages before 1.0.86 have no source copy, so for an older
**Base** compare the fork with the 1.0.86 source in full.

## Adding a fork

Add a row here, and say at the top of the file's doc comment what differs from the engine. Fork
only when a hook slot, the `registry`, or a home-component key can't do the job: every fork is
code you now maintain by hand. See
[Fork a built-in route](https://docs.salla.dev/twilight/react/recipes/fork-a-built-in-route).
