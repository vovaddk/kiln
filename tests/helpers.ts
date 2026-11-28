import { expect, type Locator, type Page } from '@playwright/test';

export interface SeedLine {
  slug: string;
  glaze: string;
  size: string;
  qty: number;
}

/** Seed the cart before any page script runs (only on the first navigation of the test). */
export async function seedCart(page: Page, lines: SeedLine[]): Promise<void> {
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('kiln:cart:v1', value);
  }, JSON.stringify(lines));
}

export const DEMO_CART: SeedLine[] = [
  { slug: 'morning-mug', glaze: 'celadon', size: 'l', qty: 2 },
  { slug: 'everyday-bowl', glaze: 'chalk', size: 'm', qty: 1 },
];

/** Test card from the checkout's own demo notice; this shop never sends it anywhere. */
export const TEST_CARD = '4242 4242 4242 4242';

/**
 * Swatches and size pills are native inputs stretched invisibly over a styled <label>.
 * Click the label, as a person does, then assert the input really changed.
 */
export async function pick(input: Locator): Promise<void> {
  await input.locator('xpath=ancestor::label[1]').click();
  await expect(input).toBeChecked();
}
