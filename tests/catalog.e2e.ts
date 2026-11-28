import { expect, test } from '@playwright/test';
import { pick } from './helpers.ts';

test.describe('catalogue', () => {
  test('filters, sort and view are restored from the URL', async ({ page }) => {
    await page.goto('/shop/?cat=vases&sort=price-desc&view=list');
    await expect(page.getByRole('heading', { level: 1, name: 'Vases' })).toBeVisible();
    await expect(page).toHaveTitle(/^Vases ·/);
    await expect(page.getByRole('checkbox', { name: /Vases/ })).toBeChecked();
    await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('price-desc');
    await expect(page.getByRole('radio', { name: 'List' })).toBeChecked();
    const titles = page.locator('.card__title');
    await expect(titles).toHaveText(['Amphora Vase', 'Tall Moon Vase', 'Ikebana Vessel', 'Bud Vase']);
  });

  test('changing filters updates the URL and history, chips remove filters', async ({ page }) => {
    await page.goto('/shop/');
    await expect(page.locator('[data-result-count]')).toHaveText('24 pieces');

    await page.getByRole('checkbox', { name: /Bowls/ }).check();
    await expect(page).toHaveURL(/\?cat=bowls$/);
    await expect(page.locator('[data-result-count]')).toHaveText('5 pieces');
    await page.getByRole('switch', { name: 'In stock only' }).check();
    await expect(page).toHaveURL(/cat=bowls&stock=1/);

    await page.goBack();
    await expect(page).toHaveURL(/\?cat=bowls$/);
    await expect(page.getByRole('switch', { name: 'In stock only' })).not.toBeChecked();

    await page.getByRole('button', { name: 'Remove filter: Bowls' }).click();
    await expect(page).toHaveURL(/\/shop\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Shop everything' })).toBeVisible();
  });

  test('search with no results shows the empty state and can be cleared', async ({ page }) => {
    await page.goto('/shop/?q=porcelain');
    await expect(page.getByRole('heading', { name: 'Nothing on the shelf matches' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    await expect(page.locator('[data-result-count]')).toHaveText('24 pieces');
  });

  test('"show more" reveals the next page, keeps it in the URL and moves focus', async ({ page }) => {
    await page.goto('/shop/');
    await page.getByRole('button', { name: 'Show 9 more' }).click();
    await expect(page.locator('.card')).toHaveCount(18);
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('.card__title a').nth(9)).toBeFocused();
    await page.reload();
    await expect(page.locator('.card')).toHaveCount(18);
  });

  test('price range filters by base price', async ({ page }) => {
    await page.goto('/shop/?min=100');
    await expect(page.locator('[data-result-count]')).toHaveText('5 pieces');
    const prices = await page.locator('.card__price span:last-child').allTextContents();
    expect(prices.length).toBeGreaterThan(0);
    for (const p of prices) expect(Number(p.replace(/[^\d.]/g, ''))).toBeGreaterThanOrEqual(100);
    await expect(page.getByRole('button', { name: /Remove filter: €100/ })).toBeVisible();
  });

  test('slow network shows skeletons and a "still loading" notice', async ({ page }) => {
    await page.goto('/shop/?network=slow');
    await expect(page.locator('.card--skeleton').first()).toBeVisible();
    await expect(page.locator('[data-results]')).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByText(/Still loading pieces/)).toBeVisible({ timeout: 2500 });
    await expect(page.locator('.card__title').first()).toBeVisible({ timeout: 6000 });
  });

  test('offline network shows an error with a working retry', async ({ page }) => {
    await page.goto('/shop/?network=offline');
    await expect(page.getByRole('alert')).toContainText('The shelves didn’t load');
    await page.evaluate(() => sessionStorage.setItem('kiln:network', 'fast'));
    await page.getByRole('button', { name: 'Demo states' }).click();
    await page.getByRole('radio', { name: /Fast/ }).check();
    await expect(page.locator('.card__title').first()).toBeVisible();
  });

  test('mobile filters open in a dialog and return focus @mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile layout only');
    await page.goto('/shop/');
    const open = page.getByRole('button', { name: /Filters/ });
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'Filters' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('checkbox', { name: /Plates/ }).check();
    await expect(dialog.getByRole('button', { name: 'Show 3 pieces' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    await expect(page).toHaveURL(/cat=plates/);
  });
});

test.describe('product page', () => {
  test('out-of-stock variant offers "notify me" with validation', async ({ page }) => {
    await page.goto('/product/morning-mug/?glaze=shino&size=l');
    await expect(page.getByText('Out of stock in Shino · Large.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Add to cart/ })).toHaveCount(0);
    const form = page.getByRole('form', { name: /Notify me/ });
    await form.getByRole('button', { name: 'Notify me' }).click();
    await expect(form.getByRole('textbox', { name: 'Email address' })).toBeFocused();
    await expect(form.locator('#notify-email-error')).toHaveText('Enter your email address.');
    await form.getByRole('textbox', { name: 'Email address' }).fill('taras@example.com');
    await form.getByRole('button', { name: 'Notify me' }).click();
    await expect(page.getByRole('heading', { name: 'You’re on the list' })).toBeFocused();

    // Switching to an in-stock size restores the buy button.
    await pick(page.getByRole('radio', { name: /Small/ }));
    await expect(page.getByText('Only 1 left in Shino · Small')).toBeVisible();
    await expect(page.getByRole('button', { name: /Add to cart/ })).toBeVisible();
  });

  test('sold-out product and unknown product states', async ({ page }) => {
    await page.goto('/product/serving-platter/');
    await expect(page.getByText(/Sold out in every glaze/)).toBeVisible();
    await page.goto('/product/?p=does-not-exist');
    await expect(page.getByRole('heading', { level: 1, name: 'This piece isn’t on the shelf' })).toBeVisible();
  });

  test('gallery: buttons, thumbnails, arrow keys and zoom lightbox', async ({ page }) => {
    await page.goto('/product/tall-moon-vase/');
    const viewport = page.getByRole('region', { name: /Tall Moon Vase images/ });
    await page.getByRole('button', { name: 'Next image' }).click();
    await expect(page.getByRole('button', { name: /Show image 2/ })).toHaveAttribute('aria-current', 'true');
    await page.getByRole('button', { name: /Show image 4/ }).click();
    await expect(page.getByRole('button', { name: /Show image 4/ })).toHaveAttribute('aria-current', 'true');
    await viewport.focus();
    await page.keyboard.press('Home');
    await expect(page.getByRole('button', { name: /Show image 1/ })).toHaveAttribute('aria-current', 'true');

    await page.getByRole('button', { name: 'Zoom' }).click();
    const lightbox = page.getByRole('dialog', { name: /^Tall Moon Vase, \d of 5$/ });
    await expect(lightbox).toHaveAccessibleName('Tall Moon Vase, 1 of 5');
    await page.keyboard.press('+');
    await expect(lightbox.locator('[data-readout]')).toHaveText('150%');
    await page.keyboard.press('0');
    await expect(lightbox.locator('[data-readout]')).toHaveText('100%');
    await page.keyboard.press('ArrowRight');
    await expect(lightbox).toHaveAccessibleName(/2 of 5/);
    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();
    await expect(page.getByRole('button', { name: /Show image 2/ })).toHaveAttribute('aria-current', 'true');
  });

  test('swipe moves the gallery on touch screens @mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await page.goto('/product/bud-vase/');
    const viewport = page.locator('[data-viewport]');
    await viewport.evaluate((el) => el.scrollTo({ left: el.clientWidth * 2 }));
    await expect(page.getByRole('button', { name: /Show image 3/ })).toHaveAttribute('aria-current', 'true');
  });
});

test.describe('cart', () => {
  test('persists across reloads, enforces stock and tracks free shipping', async ({ page }) => {
    await page.goto('/product/tall-moon-vase/?glaze=celadon');
    await expect(page.getByText('Only 1 left in Celadon')).toBeVisible();
    await page.getByRole('button', { name: /Add to cart/ }).click();
    const drawer = page.getByRole('dialog', { name: 'Your cart' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText('That’s every piece we have in this glaze.')).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'One more' })).toBeDisabled();
    await expect(drawer.getByText('Free shipping unlocked.')).toBeVisible();

    // Escape closes the drawer; focus goes back to a sensible place on the page.
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('button', { name: 'View cart' })).toBeFocused();

    await page.goto('/cart/');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Tall Moon Vase' })).toBeVisible();
    await expect(page.getByTestId('cart-total')).toHaveText('€120');

    await page.getByRole('button', { name: /Remove Tall Moon Vase/ }).click();
    await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Your cart' })).toBeFocused();
  });

  test('quantity stepper and typed quantities are clamped to stock', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__seeded')) {
        sessionStorage.setItem('__seeded', '1');
        localStorage.setItem('kiln:cart:v1', JSON.stringify([{ slug: 'morning-mug', glaze: 'tenmoku', size: 'l', qty: 1 }]));
      }
    });
    await page.goto('/cart/');
    await expect(page.getByText('Add €80 more for free shipping')).toBeVisible();
    await page.getByRole('button', { name: 'One more' }).click();
    await expect(page.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2');
    await expect(page.getByRole('button', { name: 'One more' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'One more' })).not.toBeFocused();
    await page.getByRole('spinbutton', { name: 'Quantity' }).fill('9');
    await page.getByRole('spinbutton', { name: 'Quantity' }).press('Enter');
    await page.getByRole('spinbutton', { name: 'Quantity' }).blur();
    await expect(page.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2');
  });

  test('header cart drawer is keyboard operable', async ({ page }) => {
    await page.goto('/about/');
    const cartButton = page.getByRole('button', { name: 'Cart, 0 items' });
    await cartButton.focus();
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog', { name: 'Your cart' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cartButton).toBeFocused();
  });

  test('theme toggle overrides the system scheme and persists', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
    await page.reload();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    // Back to the system preference: the override is removed, not pinned to "light".
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
    expect(await page.evaluate(() => localStorage.getItem('color-scheme'))).toBeNull();
  });
});
