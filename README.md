# kiln.

A multi-page storefront for a fictional handmade-ceramics studio in Lviv: catalogue with URL-driven filters, product pages with a swipe-and-zoom gallery and variant stock, a persistent cart drawer, and a validated checkout. Every state is designed: loading skeletons, slow network, offline errors with retry, empty results, sold-out variants and “notify me”.

![Kiln home page on desktop](docs/screenshots/home-desktop-light.jpg)

<img src="docs/screenshots/product-mobile-dark.jpg" alt="Product page on a phone, dark theme" width="260" /> <img src="docs/screenshots/shop-filtered-tablet-dark.jpg" alt="Catalogue filtered by two glazes in list view on a tablet" width="340" />

**Live demo:** https://vovaddk.github.io/kiln/

Practice project. Kiln, its potters, products and address are invented; checkout never takes payment and nothing leaves the browser.

## Why vanilla Vite + TypeScript

The other landing pages in this profile are Astro. A store is a different problem: shared client state (cart, filters, stock) across real page navigations. This one is built without a UI framework to show the platform doing that work:

- **A real multi-page app.** Eight HTML entry points plus one pre-rendered page per product, so the browser does routing, history and scroll restoration, and pages animate into each other with **cross-document view transitions** (the card image morphs into the product hero).
- **A ~100-line Vite plugin instead of a site generator** ([`plugins/kiln-html.ts`](plugins/kiln-html.ts)): HTML partials, `aria-current` on nav links at build time, inline SVG rendered at build time for above-the-fold art, and per-product HTML files with their own `<title>` and description.
- **Modern CSS doing layout work:** cascade layers, fluid type and space scales with `clamp()`, `light-dark()` colour tokens, subgrid, container queries, `:has()`, `@starting-style` for dialog animations, `content-visibility` for off-screen art.
- **Native elements for behaviour:** `<dialog>` for the drawers and lightbox (focus containment and Escape for free), `popover` for the demo panel, `<details name>` accordions, constraint validation for forms.

No runtime dependencies beyond three self-hosted fonts. The heaviest page, product, loads about 26 kB of gzipped JavaScript in total; two thirds of that is the shared chunk with the catalogue data, the SVG generator, the cart store and form validation.

## Features

**Catalogue**
- Filters for form, glaze colour (styled as glaze test tiles), a dual-thumb price range and “in stock only”, plus search, five sort orders and a grid / list layout toggle
- All of it lives in the URL: bookmark, share, reload or press Back and you get the same view; removable filter chips; facet counts per form
- “Show more” pagination that keeps its page in the URL and moves keyboard focus to the first new product
- Skeleton cards with fixed geometry (zero layout shift), a “still loading” notice after 1.5 s, an error panel with retry, and a designed empty state

**Product page**
- Gallery on a native scroll-snap track, so swipe and trackpad momentum are the browser’s own; buttons, thumbnails, arrow keys, Home / End
- Full-screen zoom with wheel, pinch, double-tap, drag to pan and +/− / 0 keys
- Glaze and size pickers update price, artwork, the URL (`?glaze=celadon&size=l`) and live stock, and mark sold-out combinations
- Low-stock warnings, sold-out-in-every-glaze state and a validated “notify me” form; related pieces scored by form, glaze and firing

**Cart and checkout**
- Cart drawer and cart page share one store in `localStorage`: validated on load, clamped to stock, synced across tabs
- Free-shipping progress drawn as a kiln pyrometer (0° → cone 10)
- Checkout with native validation plus custom rules: postcode format per country, Luhn check on the card number, expiry in the future, conditional address block for studio pickup
- Errors appear after you leave a field, not while you type; an error summary with links to each field takes focus on submit; `aria-invalid` and `aria-describedby` stay in sync with what is shown
- Order summary sidebar that becomes a disclosure on phones; fake processing with a failure path and retry; a confirmation page

**Everywhere**
- Light and dark themes from the OS, with a two-state override that never pins your OS setting by accident
- Responsive from 320 to 1920 px, two products per row on phones, `prefers-reduced-motion` respected (no view transitions, no shimmer)
- Skip link, landmarks, one `h1` per page, visible focus rings, focus kept or moved deliberately whenever content re-renders
- **Demo states panel** (bottom-left): switch the fake network between fast, slow 3G and offline, fill or empty the cart, jump to sold-out and empty states

All product images are drawn in code ([`src/lib/vessel.ts`](src/lib/vessel.ts)): each shape is a half-profile mirrored into a silhouette, then “dipped” in glaze that stops above the foot with a dripping edge and raw speckled clay below. Five views per product, crisp at any zoom.

## Screenshots

| | |
| --- | --- |
| ![Catalogue](docs/screenshots/shop-desktop-light.jpg) | ![Product page](docs/screenshots/product-desktop-light.jpg) |
| Catalogue, 1440 px | Product with variant picker |
| ![Cart drawer](docs/screenshots/cart-drawer-desktop-light.jpg) | ![Checkout errors](docs/screenshots/checkout-errors-desktop-light.jpg) |
| Cart drawer with free-shipping meter | Checkout after an empty submit |
| ![Sold out](docs/screenshots/product-sold-out-tablet-light.jpg) | ![Order confirmed](docs/screenshots/order-desktop-dark.jpg) |
| Sold out, with “notify me” (tablet) | Confirmation, dark theme |

<img src="docs/screenshots/home-mobile-light.jpg" alt="Home on a phone" width="190" /> <img src="docs/screenshots/shop-loading-mobile-light.jpg" alt="Catalogue loading on a slow network" width="190" /> <img src="docs/screenshots/checkout-mobile-light.jpg" alt="Checkout on a phone" width="190" /> <img src="docs/screenshots/not-found-mobile-dark.jpg" alt="404 page, dark theme" width="190" />

More in [`docs/screenshots`](docs/screenshots): offline catalogue, empty cart, studio page, home in dark mode.

## Quality

**Tests:** 57 Playwright tests on the production build, desktop Chrome and a Pixel 7 profile.
- [`buy-flow.e2e.ts`](tests/buy-flow.e2e.ts): home → filter → product → variant → cart drawer → checkout errors → valid order → confirmation, plus shipping maths, custom validation rules and an offline order with retry
- [`catalog.e2e.ts`](tests/catalog.e2e.ts): URL state and history, chips, empty / slow / offline states, “show more” focus, mobile filter dialog, gallery and lightbox keys, notify-me, stock clamping, drawer keyboard use, theme override
- [`pages.a11y.ts`](tests/pages.a11y.ts): axe-core (WCAG 2.2 AA + best practices) on every page and state, open drawers and dialogs included, in light **and** dark

**Lighthouse 13.6** (`npm run lighthouse`, production build served by `vite preview`, default mobile throttling and the desktop preset):

| Page | Device | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | mobile | 99 | 100 | 100 | 100 | 1.4 s | 0.001 |
| Shop | mobile | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| Product | mobile | 100 | 100 | 100 | 100 | 1.2 s | 0 |
| Cart | mobile | 100 | 100 | 100 | 100 | 1.0 s | 0 |
| Checkout | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| Studio | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| 404 | mobile | 100 | 100 | 100 | 100 | 0.8 s | 0 |
| Home | desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 |
| Shop | desktop | 100 | 100 | 100 | 100 | 0.2 s | 0.017 |
| Product | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |
| Cart | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |
| Checkout | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |
| Studio | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |
| 404 | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |

Lowest score across the 56 measurements: 99. Measured locally on 28 November 2026. Numbers from a public host will differ a little; CI reruns Lighthouse on every push and posts the table to the job summary.

## Project structure

```
index.html, shop/, product/, cart/,      one HTML entry per page; product/ is the template
checkout/, order/, about/, 404.html      for the 24 pre-rendered product pages
partials/        head, header, footer, drawers and the demo panel, included at build time
plugins/         kiln-html.ts: partials, base path, build-time SVG, per-product pages
src/
  data/          catalogue (products, glazes, stock) and build-time renders
  lib/           fake API with network modes, cart store, validation, SVG pottery,
                 a tiny escaping html`` template, announcer for screen readers
  components/    shared boot (theme, drawers, demo panel), product card, cart lines,
                 gallery + lightbox, async states
  pages/         one entry script per page
  styles/        tokens, base, components, pages in cascade layers
tests/           Playwright e2e and axe suites
scripts/         lighthouse.mjs and screenshots.mjs
```

## Scripts

| Command               | What it does                                                        |
| --------------------- | ------------------------------------------------------------------- |
| `npm run dev`         | Start the dev server                                                |
| `npm run build`       | Type-check, then build all pages into `dist/`                       |
| `npm run preview`     | Serve the built site on port 4173                                   |
| `npm run typecheck`   | TypeScript only                                                     |
| `npm test`            | Serve the build and run every Playwright project (e2e, mobile, axe) |
| `npm run test:e2e`    | Desktop e2e only                                                    |
| `npm run test:a11y`   | axe suite only                                                      |
| `npm run lighthouse`  | Lighthouse for 7 pages × 2 devices against a running preview        |
| `npm run screenshots` | Regenerate `docs/screenshots` against a running preview             |

First run: `npx playwright install chromium`. Lighthouse and screenshots reuse Playwright’s Chromium, so no separate Chrome is needed.

## Notes

- The site is served from `/kiln/` on GitHub Pages. The deploy workflow sets `BASE`, the plugin rewrites `%BASE%` in HTML and scripts use `import.meta.env.BASE_URL`.
- Every push to `main` runs type-check, build and the full test suite, then Lighthouse in a report-only job (`ci.yml`), and deploys to GitHub Pages (`deploy.yml`). In the repository settings, set Pages → Source to “GitHub Actions”.
- Pages whose content comes synchronously from data or `localStorage` (product, cart, checkout, order) mark their entry script `blocking="render"` at build time, so their first frame already holds real content. That is what keeps CLS at 0 and lets the product hero join the view transition.
- Cart and checkout are left indexable to meet the Lighthouse SEO target. A real store would add `noindex` to them; the order confirmation page here does, and is left out of the table for that reason.
- The test card in the checkout notice is the standard `4242 4242 4242 4242`. The form validates it with a Luhn check and then discards it.
- Fonts: Gloock, Schibsted Grotesk and Martian Mono, self-hosted from Fontsource under the SIL Open Font License. No photos are used; every illustration is generated SVG.
