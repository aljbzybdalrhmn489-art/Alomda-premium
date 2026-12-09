// Same path string as `createFileRoute(...)` in `app/routes/$slug.p$id.tsx`.
export const PRODUCT_ROUTE_ID = '/{-$locale}/$slug/p{$id}';

// Same path string as `createFileRoute(...)` in `app/routes/index.tsx`.
export const HOME_ROUTE_ID = '/{-$locale}/';

// Engine route id of a category's product list (`/{slug}/c{id}`).
export const CATEGORY_ROUTE_ID = '/{-$locale}/$slug/c{$id}';

// Same path string as `createFileRoute(...)` in `app/routes/categories.tsx`.
export const CATEGORIES_ROUTE_ID = '/{-$locale}/categories';

// Same path string as `createFileRoute(...)` in `app/routes/cart.tsx`.
export const CART_ROUTE_ID = '/{-$locale}/cart';

// Same path string as `createFileRoute(...)` in `app/routes/brands.tsx`.
export const BRANDS_ROUTE_ID = '/{-$locale}/brands';
