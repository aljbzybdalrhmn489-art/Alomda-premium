# Alomda Premium

A custom React storefront theme for [Salla](https://salla.sa) stores, built
Arabic-first (RTL) with English support. It renders server-side on Salla's
Twilight theme engine (`@salla.sa/twilight-theme-engine`, TanStack Start and
Vite).

The merchant chooses the look in the Salla theme editor:

- **Rukn Rawai Al Khaleej**: the brand header, footer, mobile bottom bar and
  pages (categories, brands, cart, account), with its own home page blocks.
- **Classic**: the original layout, kept intact for stores that select it.

Other features: home page blocks arranged from the theme editor, and a
floating WhatsApp button that appears only once the store's WhatsApp number is
set.

## Origin and licenses

This theme started from Salla's React theme starter and keeps its MIT license
and copyright notice (see [`LICENSE`](LICENSE)). It is built on these Salla
packages, each under its own license:

| Package                               | License |
| ------------------------------------- | ------- |
| `@salla.sa/twilight-theme-engine`     | MIT     |
| `@salla.sa/twilight-components-react` | GPL-3.0 |
| `@salla.sa/twilight-tailwind-theme`   | GPL-3.0 |

Engine components copied into the theme and changed are listed in
[`FORKS.md`](FORKS.md).

## Requirements

pnpm 10 or later, and Node.js 22 (22.22.2 or later), 24 (24.15.0 or later) or
26+.

## Local development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173/ar` (or `/en`), not `/`. The dev server renders
against the store in `.env` (`VITE_STORE_DOMAIN`, written by
`salla theme dev --store`). That file is local only and git-ignored; a
published theme takes its store from the visitor's address.

Changes made in the local theme editor are saved to `twilight.preview.json`,
also local only and git-ignored. They never reach a merchant's store: the
merchant sets the theme up in Salla's own theme editor.

## Scripts

| Script                | Description                         |
| --------------------- | ----------------------------------- |
| `pnpm dev`            | Start the Vite dev server (workerd) |
| `pnpm build`          | Production build                    |
| `pnpm preview`        | Preview the production build        |
| `pnpm typecheck`      | TypeScript type checking            |
| `pnpm test`           | Run the test suite (Vitest)         |
| `pnpm check:manifest` | Validate `twilight.json`            |

## Deployment

Salla builds and publishes the theme on its own infrastructure, from the
theme's repository, through the Salla Partners portal or `salla theme publish`.
No deploy configuration, credentials or server runtime settings ship with this
project.

## Support

The support contact is the `author_email` in [`twilight.json`](twilight.json).
