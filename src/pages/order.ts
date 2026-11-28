import { boot } from '../components/boot.ts';
import { getGlaze, getProduct } from '../data/catalog.ts';
import { SHIPPING, type ShippingMethod, type Totals } from '../lib/cart.ts';
import { $, html, raw, url } from '../lib/dom.ts';
import { longDate, money } from '../lib/format.ts';
import { productArt } from '../lib/vessel.ts';

boot();

interface Order {
  id: string;
  placedAt: string;
  email: string;
  name: string;
  method: ShippingMethod;
  address: string | null;
  lines: { slug: string; glaze: string; size: string; qty: number; name: string; variant: string; total: number }[];
  totals: Totals;
}

const host = $('[data-order]')!;
const requested = new URLSearchParams(location.search).get('id');

function read(): Order | null {
  try {
    const o = JSON.parse(sessionStorage.getItem('kiln:last-order') ?? 'null') as Order | null;
    return o && Array.isArray(o.lines) && typeof o.id === 'string' ? o : null;
  } catch {
    return null;
  }
}

const order = read();

if (!order || (requested && requested !== order.id)) {
  host.innerHTML = String(html`<div class="state state--page">
    <h1 tabindex="-1">No recent order to show</h1>
    <p>Order confirmations live in this browser tab only, and this one has none. If you just placed an order, it may have been in another tab.</p>
    <div class="state__actions"><a class="btn btn--accent" href="${url('shop/')}">Browse the shop</a></div>
  </div>`);
} else {
  const firstName = order.name.split(/\s+/)[0] ?? '';
  const eta = new Date(order.placedAt);
  eta.setDate(eta.getDate() + (order.method === 'express' ? 1 : order.method === 'pickup' ? 2 : 5));
  host.innerHTML = String(html`
    <section class="confirm" aria-labelledby="confirm-title">
      <div class="confirm__seal" aria-hidden="true">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 5"/><circle cx="60" cy="60" r="44" fill="currentColor" opacity=".12"/><path d="m40 61 13 13 28-30" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
      <p class="eyebrow">Order ${order.id}</p>
      <h1 id="confirm-title" tabindex="-1">Thank you${firstName ? `, ${firstName}` : ''}. It’s on the wrapping table.</h1>
      <p class="lede">We sent a confirmation to <strong>${order.email}</strong>. Well, we would have: Kiln is a demo, so nothing was charged and nothing will arrive.</p>
    </section>
    <div class="confirm-grid">
      <section class="confirm-card" aria-labelledby="what-title">
        <h2 id="what-title">What you ordered</h2>
        <ul class="mini-lines" role="list">
          ${order.lines.map((l) => {
            const p = getProduct(l.slug);
            const g = getGlaze(l.glaze);
            return html`<li class="mini-line">
              <span class="mini-line__art">${p && g ? raw(productArt({ product: p, glaze: g, label: '' })) : ''}<span class="mini-line__qty" aria-hidden="true">${l.qty}</span></span>
              <span class="mini-line__text"><span class="mini-line__name">${l.name}</span><span class="mini-line__variant">${l.variant} · Qty ${l.qty}</span></span>
              <span class="mini-line__price">${money(l.total)}</span>
            </li>`;
          })}
        </ul>
        <dl class="summary-rows">
          <div><dt>Subtotal</dt><dd>${money(order.totals.subtotal)}</dd></div>
          <div><dt>${SHIPPING[order.method].label}</dt><dd>${order.totals.shipping === 0 ? 'Free' : money(order.totals.shipping)}</dd></div>
          <div class="summary-rows__total"><dt>Total paid</dt><dd>${money(order.totals.total)}</dd></div>
        </dl>
      </section>
      <section class="confirm-card" aria-labelledby="next-title">
        <h2 id="next-title">What happens next</h2>
        <ol class="timeline" role="list">
          <li class="is-done"><strong>Order received</strong><span>${longDate(order.placedAt)}</span></li>
          <li><strong>Wrapped in recycled paper</strong><span>Within 2 working days</span></li>
          <li><strong>${order.method === 'pickup' ? 'Ready on the pickup shelf' : 'On its way'}</strong><span>${order.method === 'pickup' ? 'vul. Kurbasa 9, Lviv' : order.address ?? ''}</span></li>
          <li><strong>${order.method === 'pickup' ? 'Collect by' : 'Expected by'}</strong><span>${longDate(eta)}</span></li>
        </ol>
        <a class="btn btn--ghost" href="${url('shop/')}">Keep browsing</a>
      </section>
    </div>`);
  // Move focus to the confirmation heading so screen readers start at the outcome.
  $('#confirm-title')?.focus({ preventScroll: true });
}
