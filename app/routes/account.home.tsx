import { createFileRoute } from '@tanstack/react-router';
import themeTranslations from 'virtual:twilight/theme-translations';
import { RuknAccountHome } from '../components/account/RuknAccountHome';

/** A string from the theme's own locale files (a loader/head can't use hooks). */
function text(locale: string | undefined, key: string, fallback: string): string {
  const pack = (themeTranslations as Record<string, Record<string, string> | undefined>)[
    `${locale || 'ar'}.trans`
  ];
  return pack?.[key] ?? fallback;
}

/**
 * `/account/home` — "My account": the customer's summary and links
 * (`RuknAccountHome`), inside the engine's account layout, which reads the
 * frame's title from `page`. Declared in `app/routes.ts`. The engine's
 * account layout takes named child pages only (an index at `/account` is
 * dropped), hence `/home`.
 */
export const Route = createFileRoute('/{-$locale}/account/home')({
  // Its own trail (Home › My account): the layout's default puts a "My account"
  // crumb (the profile) before the title, which here would repeat it.
  loader: ({ params }) => {
    const title = text(params.locale, 'blocks.rukn.account_title', 'My account');
    return {
      page: {
        title,
        breadcrumbs: [
          { name: text(params.locale, 'common.titles.home', 'Home'), url: '/' },
          { name: title, url: '/account/home' },
        ],
      },
    };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.page.title ?? 'My account' }, { name: 'robots', content: 'noindex' }],
  }),
  component: RuknAccountHome,
});
