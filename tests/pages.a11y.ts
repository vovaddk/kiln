import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { DEMO_CART, seedCart } from './helpers.ts';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function audit(page: Page) {
  // Axe samples one frame: let entrance and drawer animations finish, or it measures a
  // half-faded button. Endless ones (loading skeletons) have no end to wait for.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime as number))
        .map((a) => a.finished),
    ),
  );
  const results = await new AxeBuilder({ page })
    .withTags(TAGS)
    // The fixed "Demo states" pill is a dev affordance, not page content.
    .exclude('.lab-trigger')
    .analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

const PAGES: { name: string; path: string; cart?: boolean; ready?: (page: Page) => Promise<void> }[] = [
  { name: 'home', path: '/', ready: (p) => p.locator('[data-featured] .card__title').first().waitFor() },
  { name: 'shop', path: '/shop/', ready: (p) => p.locator('[data-results] .card__title').first().waitFor() },
  { name: 'shop (list view, filtered)', path: '/shop/?glaze=celadon&view=list', ready: (p) => p.locator('.card__title').first().waitFor() },
  { name: 'shop (empty)', path: '/shop/?q=porcelain', ready: (p) => p.getByText('Nothing on the shelf matches').waitFor() },
  { name: 'shop (offline)', path: '/shop/?network=offline', ready: (p) => p.getByRole('alert').waitFor() },
  { name: 'product', path: '/product/morning-mug/', ready: (p) => p.getByRole('button', { name: /Add to cart/ }).waitFor() },
  { name: 'product (notify me)', path: '/product/morning-mug/?glaze=shino&size=l', ready: (p) => p.getByText('Notify me when it’s back').waitFor() },
  { name: 'product (sold out)', path: '/product/round-teapot/', ready: (p) => p.getByText(/Sold out in every glaze/).waitFor() },
  { name: 'product (unknown)', path: '/product/?p=nope' },
  { name: 'cart', path: '/cart/', cart: true },
  { name: 'cart (empty)', path: '/cart/' },
  { name: 'checkout', path: '/checkout/', cart: true },
  { name: 'order (none)', path: '/order/' },
  { name: 'about', path: '/about/' },
  { name: '404', path: '/404.html' },
];

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} scheme`, () => {
    test.use({ colorScheme: scheme });

    for (const def of PAGES) {
      test(`${def.name} has no axe violations`, async ({ page }) => {
        if (def.cart) await seedCart(page, DEMO_CART);
        await page.goto(def.path);
        if (def.ready) await def.ready(page);
        await audit(page);
      });
    }

    test('open cart drawer has no axe violations', async ({ page }) => {
      await seedCart(page, DEMO_CART);
      await page.goto('/about/');
      await page.getByRole('button', { name: /^Cart/ }).click();
      await page.getByRole('dialog', { name: 'Your cart' }).waitFor();
      await audit(page);
    });

    test('checkout with validation errors has no axe violations', async ({ page }) => {
      await seedCart(page, DEMO_CART);
      await page.goto('/checkout/');
      await page.getByRole('button', { name: /Place order/ }).click();
      await page.getByRole('heading', { name: /things to fix/ }).waitFor();
      await audit(page);
    });

    test('demo states panel and mobile menu have no axe violations', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await page.getByRole('button', { name: 'Open menu' }).click();
      await page.getByRole('dialog', { name: 'Menu' }).waitFor();
      await audit(page);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Demo states' }).click();
      await page.getByRole('heading', { name: 'Demo states' }).waitFor();
      await audit(page);
    });
  });
}
