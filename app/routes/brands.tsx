import { createFileRoute } from '@tanstack/react-router';
import { Brands } from '@salla.sa/twilight-theme-engine/routes/brands';
import type { BrandsPageProps } from '@salla.sa/twilight-theme-engine/routes/brands';
import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import { RuknBrandsPage } from '../components/brands/RuknBrandsPage';
import { useRuknChrome } from '../hooks/useRuknChrome';

/**
 * `/brands`, taken over from the engine (no `@auto-generated` marker): the
 * engine's own loader (the store's first page of brands from Salla, with the
 * cursor to the rest) and head are kept. With the Rukn look
 * (`header_style: rukn`) the page is `RuknBrandsPage`; otherwise the engine's
 * directory, unchanged.
 */
export const Route = createFileRoute('/{-$locale}/brands')({
  loader: ({ params }): Promise<BrandsPageProps> => Brands.loader({ locale: params.locale }),
  head: withHead(Brands),
  component: BrandsComponent,
});

function BrandsComponent() {
  const data: BrandsPageProps = Route.useLoaderData();
  const rukn = useRuknChrome();
  if (rukn.header) return <RuknBrandsPage {...data} />;
  return <Brands.Component {...data} />;
}
