/**
 * Full-page screenshots of every page at mobile / tablet / desktop widths,
 * in light and dark, against a running server (default: `npm run preview`).
 *
 *   node scripts/screenshots.mjs                         # → docs/screenshots
 *   node scripts/screenshots.mjs --out tmp --url http://localhost:5173 --all
 *
 * By default only the set used in the README is written; `--all` captures
 * every page × width × scheme for visual review.
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = opt('url', 'http://localhost:4173').replace(/\/$/, '');
const OUT = resolve(opt('out', 'docs/screenshots'));
const ALL = args.includes('--all');

const WIDTHS = { mobile: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } };

const CART = [
  { slug: 'morning-mug', glaze: 'celadon', size: 'l', qty: 2 },
  { slug: 'tall-moon-vase', glaze: 'celadon', size: 'one', qty: 1 },
  { slug: 'everyday-bowl', glaze: 'chalk', size: 'm', qty: 1 },
];
const ORDER = {
  id: 'KLN-47-3141',
  placedAt: '2026-11-27T10:00:00.000Z',
  email: 'olena@example.com',
  name: 'Olena Kovalenko',
  method: 'standard',
  address: 'vul. Shevchenka 12, 79000 Lviv, Ukraine',
  lines: [
    { slug: 'morning-mug', glaze: 'celadon', size: 'l', qty: 2, name: 'Morning Mug', variant: 'Celadon', total: 80 },
    { slug: 'tall-moon-vase', glaze: 'celadon', size: 'one', qty: 1, name: 'Tall Moon Vase', variant: 'Celadon', total: 120 },
  ],
  totals: { subtotal: 200, shipping: 0, total: 200, freeShipping: true, remainingForFree: 0, progress: 100 },
};

/** name → { path, setup?(page) } */
const PAGES = {
  home: { path: '/' },
  shop: { path: '/shop/' },
  'shop-filtered': { path: '/shop/?glaze=celadon,tenmoku&view=list' },
  product: { path: '/product/morning-mug/?glaze=celadon&size=l' },
  'product-sold-out': { path: '/product/serving-platter/' },
  'cart-drawer': {
    path: '/product/tall-moon-vase/',
    cart: true,
    async setup(page) {
      await page.getByRole('button', { name: /^Cart/ }).click();
      await page.locator('#cart-drawer[open]').waitFor();
      await page.waitForTimeout(500);
    },
    fullPage: false,
  },
  cart: { path: '/cart/', cart: true },
  'cart-empty': { path: '/cart/' },
  checkout: { path: '/checkout/', cart: true },
  'checkout-errors': {
    path: '/checkout/',
    cart: true,
    async setup(page) {
      await page.getByRole('button', { name: /Place order/ }).click();
      await page.waitForTimeout(200);
    },
  },
  order: { path: '/order/', order: true },
  about: { path: '/about/' },
  'not-found': { path: '/404.html' },
  'shop-loading': { path: '/shop/?network=slow', wait: 1800 },
  'shop-offline': { path: '/shop/?network=offline', wait: 1200 },
};

const README_SET = [
  ['home', 'desktop', 'light'],
  ['home', 'mobile', 'light'],
  ['home', 'desktop', 'dark'],
  ['shop', 'desktop', 'light'],
  ['shop-filtered', 'tablet', 'dark'],
  ['product', 'desktop', 'light'],
  ['product', 'mobile', 'dark'],
  ['product-sold-out', 'tablet', 'light'],
  ['cart-drawer', 'desktop', 'light'],
  ['cart', 'tablet', 'light'],
  ['checkout-errors', 'desktop', 'light'],
  ['checkout', 'mobile', 'light'],
  ['order', 'desktop', 'dark'],
  ['about', 'desktop', 'light'],
  ['not-found', 'mobile', 'dark'],
  ['shop-loading', 'mobile', 'light'],
  ['shop-offline', 'tablet', 'light'],
  ['cart-empty', 'mobile', 'light'],
];

const jobs = ALL
  ? Object.keys(PAGES).flatMap((p) => Object.keys(WIDTHS).flatMap((w) => ['light', 'dark'].map((s) => [p, w, s])))
  : README_SET;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

for (const [name, widthName, scheme] of jobs) {
  const def = PAGES[name];
  const context = await browser.newContext({
    viewport: WIDTHS[widthName],
    deviceScaleFactor: 1,
    colorScheme: scheme,
    reducedMotion: 'reduce',
  });
  await context.addInitScript(
    ({ cart, order }) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('kiln:cart:v1', JSON.stringify(cart ?? []));
      if (order) sessionStorage.setItem('kiln:last-order', JSON.stringify(order));
    },
    { cart: def.cart ? CART : [], order: def.order ? ORDER : null },
  );
  const page = await context.newPage();
  await page.goto(BASE + def.path, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(def.wait ?? 700);
  await page.addStyleTag({ content: '.lab-trigger{display:none!important}' });
  if (def.setup) await def.setup(page);
  // JPEG keeps the README set to a few MB; the UI has no fine gradients that suffer at q82.
  const file = `${OUT}/${name}-${widthName}-${scheme}.jpg`;
  await page.screenshot({ path: file, fullPage: def.fullPage ?? true, type: 'jpeg', quality: 82 });
  console.log('✓', file);
  await context.close();
}

await browser.close();
