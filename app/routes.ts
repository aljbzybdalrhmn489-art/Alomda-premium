import { route } from '@tanstack/virtual-file-routes';
import type { VirtualRouteNode } from '@tanstack/virtual-file-routes';

// Add or replace routes here, e.g. `route('/faq', 'faq.tsx')` from '@tanstack/virtual-file-routes'.
export const routes: VirtualRouteNode[] = [
  // The store's categories as photo tiles (the rukn bottom bar's Categories tab).
  route('/categories', 'categories.tsx'),
  // "My account" home: the customer's summary and links, inside the engine's account layout.
  route('/account/home', 'account.home.tsx'),
];
