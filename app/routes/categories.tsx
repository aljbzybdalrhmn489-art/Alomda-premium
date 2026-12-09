import { createFileRoute } from '@tanstack/react-router';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import themeTranslations from 'virtual:twilight/theme-translations';
import { CategoriesPage } from '../components/categories/CategoriesPage';

/** The page title from the theme's own locale files (a loader/head can't use hooks). */
function pageTitle(locale: string | undefined): string {
  const pack = (themeTranslations as Record<string, Record<string, string> | undefined>)[
    `${locale || 'ar'}.trans`
  ];
  return pack?.['blocks.rukn.categories'] ?? 'Categories';
}

/**
 * `/categories` — the store's categories from Salla (`category.list()`, the
 * same cached list the header menu and the home blocks read). Declared in
 * `app/routes.ts`.
 */
export const Route = createFileRoute('/{-$locale}/categories')({
  loader: async ({ params }) => ({
    categories: await category.list(),
    page: { title: pageTitle(params.locale) },
  }),
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.page.title ?? 'Categories' }] }),
  component: CategoriesRoute,
});

function CategoriesRoute() {
  const { categories } = Route.useLoaderData();
  return <CategoriesPage categories={categories} />;
}
