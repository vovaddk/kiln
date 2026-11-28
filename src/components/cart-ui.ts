import { FREE_SHIPPING_THRESHOLD } from '../data/catalog.ts';
import { announce } from '../lib/announce.ts';
import { cart, type ResolvedLine, type Totals } from '../lib/cart.ts';
import { html, productUrl, raw, type SafeHtml } from '../lib/dom.ts';
import { money } from '../lib/format.ts';
import { icon } from '../lib/icons.ts';
import { productArt } from '../lib/vessel.ts';

export function shippingMeter(t: Totals): SafeHtml {
  const done = t.remainingForFree === 0;
  return html`<div class="pyrometer" data-done="${done}" style="--p:${t.progress}">
    <p class="pyrometer__label">
      ${done
        ? html`<span><strong>Free shipping unlocked.</strong> The kiln is at full heat.</span>`
        : html`<span>Add <strong>${money(t.remainingForFree)}</strong> more for free shipping</span>`}
      <span class="mono">${t.progress}%</span>
    </p>
    <div class="pyrometer__bar" role="progressbar" aria-label="Progress to free shipping over ${money(FREE_SHIPPING_THRESHOLD)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${t.progress}">
      <span class="pyrometer__fill"></span>
    </div>
    <p class="pyrometer__scale" aria-hidden="true"><span>0°</span><span>650°</span><span>Cone 10 · ${money(FREE_SHIPPING_THRESHOLD)}</span></p>
  </div>`;
}

export function lineItem(l: ResolvedLine, headingLevel: 'h2' | 'h3' = 'h3'): SafeHtml {
  const H = raw(headingLevel);
  const atMax = l.qty >= l.stock;
  const variant = `${l.glazeInfo.name}${l.product.sizes.length > 1 || l.sizeInfo.id !== 'one' ? ` · ${l.sizeInfo.label} (${l.sizeInfo.detail})` : ''}`;
  return html`<li class="line" data-key="${l.key}">
    <div class="line__art">${raw(productArt({ product: l.product, glaze: l.glazeInfo, label: '' }))}</div>
    <div class="line__info">
      <${H} class="line__name"><a href="${productUrl(l.product.slug)}">${l.product.name}</a></${H}>
      <p class="line__variant">${variant}</p>
      <p class="line__unit">${money(l.unitPrice)} each</p>
      ${atMax ? html`<p class="line__note">That’s every piece we have in this glaze.</p>` : ''}
    </div>
    <div class="line__controls">
      <div class="stepper stepper--sm" role="group" aria-label="Quantity, ${l.product.name}">
        <button type="button" data-act="dec" data-fkey="${l.key}:dec" aria-label="One fewer" ${l.qty <= 1 ? 'disabled' : ''}>${raw(icon.minus)}</button>
        <input type="number" inputmode="numeric" min="1" max="${l.stock}" value="${l.qty}" aria-label="Quantity" data-act="qty" data-fkey="${l.key}:qty" />
        <button type="button" data-act="inc" data-fkey="${l.key}:inc" aria-label="One more" ${atMax ? 'disabled' : ''}>${raw(icon.plus)}</button>
      </div>
      <button type="button" class="btn btn--quiet line__remove" data-act="remove" data-fkey="${l.key}:remove">Remove<span class="visually-hidden"> ${l.product.name}, ${variant}</span></button>
    </div>
    <p class="line__total"><span class="visually-hidden">Line total: </span>${money(l.total)}</p>
  </li>`;
}

/** Event delegation for quantity steppers and remove buttons inside any line list. */
export function wireLines(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
    const li = btn?.closest<HTMLElement>('.line');
    if (!btn || !li) return;
    const key = li.dataset.key!;
    const qty = cart.qtyOf(parseKey(key));
    const name = li.querySelector('.line__name')?.textContent?.trim() ?? 'Item';
    switch (btn.dataset.act) {
      case 'dec':
        cart.setQty(key, qty - 1);
        announce(`${name}: quantity ${qty - 1}`);
        break;
      case 'inc':
        cart.setQty(key, qty + 1);
        announce(`${name}: quantity ${cart.qtyOf(parseKey(key))}`);
        break;
      case 'remove':
        cart.remove(key);
        announce(`${name} removed from your cart`, { visual: true });
        break;
    }
  });
  root.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.act !== 'qty') return;
    const key = input.closest<HTMLElement>('.line')!.dataset.key!;
    const n = Number(input.value);
    if (!Number.isFinite(n) || n < 1) {
      input.value = String(cart.qtyOf(parseKey(key)));
      return;
    }
    cart.setQty(key, n);
    const actual = cart.qtyOf(parseKey(key));
    // If the clamped value equals the old one, the re-render is a no-op: fix the field by hand.
    input.value = String(actual);
    if (actual < n) announce(`Only ${actual} available, quantity set to ${actual}`, { visual: true });
  });
}

function parseKey(key: string) {
  const [slug = '', glaze = '', size = ''] = key.split('|');
  return { slug, glaze: glaze as ResolvedLine['glaze'], size };
}

/** Where focus goes when the focused line disappears: the next line, else a fallback. */
export function focusAfterRemoval(list: HTMLElement | null, fallback: HTMLElement | null): HTMLElement | null {
  return list?.querySelector<HTMLElement>('.line .line__remove') ?? fallback;
}

export function emptyCart(): SafeHtml {
  return html`<div class="state state--cart">
    <svg class="state__art" viewBox="0 0 240 150" aria-hidden="true">
      <rect x="10" y="118" width="220" height="10" rx="3" fill="currentColor" opacity=".25"/>
      <rect x="22" y="128" width="8" height="18" fill="currentColor" opacity=".18"/><rect x="210" y="128" width="8" height="18" fill="currentColor" opacity=".18"/>
      <path d="M78 118c-6-30 4-58 12-70h44c8 12 18 40 12 70Z" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6" opacity=".5"/>
      <ellipse cx="112" cy="48" rx="22" ry="5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6" opacity=".5"/>
    </svg>
    <h2>Your shelf is empty</h2>
    <p>Nothing in your cart yet. Everything in the shop is one of a kind, so if something catches your eye, don't wait for the next firing.</p>
    <div class="state__actions"><a class="btn btn--accent" href="${import.meta.env.BASE_URL}shop/">Browse the shop</a></div>
  </div>`;
}
