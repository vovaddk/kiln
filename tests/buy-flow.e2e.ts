import { expect, test } from '@playwright/test';
import { DEMO_CART, pick, seedCart, TEST_CARD } from './helpers.ts';

test.describe('buy flow', () => {
  test('home → shop → filter → product → cart drawer → checkout → confirmation @mobile', async ({ page, isMobile }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Shop the latest firing' }).click();
    await expect(page).toHaveURL(/\/shop\/\?sort=newest$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Shop everything' })).toBeVisible();

    // Filter by glaze: on mobile the filter form lives in a dialog.
    if (isMobile) {
      await page.getByRole('button', { name: /Filters/ }).click();
      await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    }
    await pick(page.getByRole('checkbox', { name: 'Celadon' }));
    await expect(page).toHaveURL(/glaze=celadon/);
    if (isMobile) await page.getByRole('button', { name: /Show \d+ pieces/ }).click();
    await expect(page.getByRole('status').filter({ hasText: /pieces/ })).toContainText('10 pieces');

    await page.getByRole('link', { name: 'Morning Mug' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Morning Mug' })).toBeVisible();

    // Variant picker updates price and URL; stock arrives from the fake API.
    await pick(page.getByRole('radio', { name: /Large/ }));
    await expect(page.locator('[data-price]')).toHaveText('€40');
    await expect(page).toHaveURL(/glaze=celadon&size=l/);
    await expect(page.getByText('In stock, ships in 2 working days')).toBeVisible();

    await page.getByRole('button', { name: 'One more' }).click();
    await expect(page.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2');
    await page.getByRole('button', { name: /Add to cart · €80/ }).click();

    // Drawer opens as a modal with focus inside it.
    const drawer = page.getByRole('dialog', { name: 'Your cart' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('heading', { name: 'Morning Mug' })).toBeVisible();
    await expect(drawer.getByTestId('drawer-subtotal')).toHaveText('€80');
    expect(await page.evaluate(() => document.activeElement?.closest('dialog')?.id)).toBe('cart-drawer');
    await expect(page.locator('[data-cart-count]')).toHaveText('2');

    await drawer.getByRole('link', { name: /Checkout/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Checkout' })).toBeVisible();

    // Submitting empty shows an error summary that receives focus.
    await page.getByRole('button', { name: /Place order/ }).click();
    const summary = page.getByRole('heading', { name: /things to fix/ });
    await expect(summary).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveAttribute('aria-invalid', 'true');

    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('olena@example.com');
    await page.getByRole('textbox', { name: 'Full name' }).fill('Olena Kovalenko');
    await page.getByRole('combobox', { name: 'Country' }).selectOption('UA');
    await page.getByRole('textbox', { name: 'Street and number' }).fill('vul. Shevchenka 12');
    await page.getByRole('textbox', { name: 'Postal code' }).fill('79000');
    await page.getByRole('textbox', { name: 'City' }).fill('Lviv');
    await page.getByRole('textbox', { name: 'Card number' }).pressSequentially(TEST_CARD.replaceAll(' ', ''));
    await expect(page.getByRole('textbox', { name: 'Card number' })).toHaveValue(TEST_CARD);
    await page.getByRole('textbox', { name: 'Name on card' }).fill('Olena Kovalenko');
    await page.getByRole('textbox', { name: 'Expiry date' }).pressSequentially('1230');
    await page.getByRole('textbox', { name: 'Security code' }).fill('123');
    await page.getByRole('checkbox', { name: /demo shop/ }).check();

    await expect(page.getByTestId('summary-total')).toHaveText('€86.90');
    await page.getByRole('button', { name: 'Place order · €86.90' }).click();

    await expect(page).toHaveURL(/\/order\/\?id=KLN-/);
    await expect(page.getByRole('heading', { level: 1, name: /Thank you, Olena/ })).toBeFocused();
    await expect(page.getByText('olena@example.com')).toBeVisible();
    await expect(page.locator('[data-cart-count]')).toHaveText('0');
  });

  test('express shipping is charged even above the free-shipping threshold', async ({ page }) => {
    await seedCart(page, [{ slug: 'tall-moon-vase', glaze: 'chalk', size: 'one', qty: 1 }]);
    await page.goto('/checkout/');
    await expect(page.getByTestId('summary-shipping')).toHaveText('Free');
    await page.getByText('Express', { exact: true }).click();
    await expect(page.getByTestId('summary-shipping')).toHaveText('€14.90');
    await expect(page.getByTestId('summary-total')).toHaveText('€134.90');
    // Pickup removes the address fields from the form, and from an open error summary.
    await page.getByRole('button', { name: /Place order/ }).click();
    await expect(page.getByRole('link', { name: 'Enter your city.' })).toBeVisible();
    await page.getByText('Studio pickup', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Street and number' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Enter your city.' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Enter your email.' })).toBeVisible();
  });

  test('custom validation: postcode format per country, Luhn check, expiry in the future', async ({ page }) => {
    await seedCart(page, DEMO_CART);
    await page.goto('/checkout/');
    await page.getByRole('combobox', { name: 'Country' }).selectOption('PL');
    const postcode = page.getByRole('textbox', { name: 'Postal code' });
    await postcode.fill('79000');
    await postcode.blur();
    await expect(page.locator('#postcode-error')).toHaveText('Enter a postal code like 00-950.');
    await expect(postcode).toHaveAttribute('aria-describedby', /postcode-error/);
    await postcode.fill('00-950');
    await expect(page.locator('#postcode-error')).toBeHidden();
    await expect(postcode).toHaveAttribute('aria-invalid', 'false');

    const card = page.getByRole('textbox', { name: 'Card number' });
    await card.pressSequentially('4242424242424241');
    await card.blur();
    await expect(page.locator('#cc-number-error')).toContainText('isn’t valid');

    // Whitespace-only text does not satisfy `required`; a phone needs real digits.
    const city = page.getByRole('textbox', { name: 'City' });
    await city.fill('   ');
    await city.blur();
    await expect(page.locator('#city-error')).toHaveText('Enter your city.');
    const phone = page.getByRole('textbox', { name: 'Phone (optional)' });
    await phone.fill('--------');
    await phone.blur();
    await expect(page.locator('#phone-error')).toContainText('7 to 15 digits');

    const exp = page.getByRole('textbox', { name: 'Expiry date' });
    await exp.pressSequentially('0120');
    await exp.blur();
    await expect(page.locator('#cc-exp-error')).toHaveText('This card has expired.');
  });

  test('offline network: order is not placed and can be retried', async ({ page }) => {
    await seedCart(page, DEMO_CART);
    await page.goto('/checkout/');

    // Switch the fake network to offline from the Demo states panel.
    await page.getByRole('button', { name: 'Demo states' }).click();
    await page.getByRole('radio', { name: /Offline/ }).check();
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('olena@example.com');
    await page.getByText('Studio pickup', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Card number' }).pressSequentially('4242424242424242');
    await page.getByRole('textbox', { name: 'Name on card' }).fill('Olena K');
    await page.getByRole('textbox', { name: 'Expiry date' }).pressSequentially('1230');
    await page.getByRole('textbox', { name: 'Security code' }).fill('123');
    await page.getByRole('checkbox', { name: /demo shop/ }).check();
    await page.getByRole('button', { name: /Place order/ }).click();

    await expect(page.getByRole('alert')).toContainText('Your order wasn’t placed');
    await expect(page.getByRole('heading', { name: 'Your order wasn’t placed' })).toBeFocused();
    await expect(page).toHaveURL(/\/checkout\/$/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kiln:cart:v1') ?? '[]').length)).toBe(2);

    await page.getByRole('button', { name: 'Demo states' }).click();
    await page.getByRole('radio', { name: /Fast/ }).check();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page).toHaveURL(/\/order\//);
    await expect(page.getByRole('heading', { level: 1, name: /Thank you, Olena/ })).toBeVisible();
  });
});
