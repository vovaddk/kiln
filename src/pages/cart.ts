import { boot } from '../components/boot.ts';
import { emptyCart, focusAfterRemoval, lineItem, shippingMeter, wireLines } from '../components/cart-ui.ts';
import { productCard } from '../components/product-card.ts';
import { products, SOLD_OUT, totalStock } from '../data/catalog.ts';
import { cart, SHIPPING, totals } from '../lib/cart.ts';
import { $, html, patch, url } from '../lib/dom.ts';
import { money, plural } from '../lib/format.ts';

boot();

const host = $('[data-cart-page]')!;
const intro = $('[data-cart-intro]')!;
const title = $('[data-cart-title]')!;
wireLines(host);

function render() {
  const lines = cart.lines();
  const t = totals('standard');
  if (!lines.length) {
    intro.textContent = '';
    const picks = products.filter((p) => !SOLD_OUT.has(p.slug)).sort((a, b) => b.featured - a.featured).slice(0, 4);
    patch(
      host,
      html`${emptyCart()}
        <section class="section" aria-labelledby="picks-title">
          <div class="section-head"><h2 id="picks-title">Start with a favourite</h2></div>
          <ul class="product-grid product-grid--compact" role="list">${picks.map((p) => productCard({ ...p, stock: totalStock(p) }))}</ul>
        </section>`,
      () => title,
    );
    return;
  }
  intro.textContent = `${plural(cart.count(), 'piece')}, packed by hand and shipped from Lviv.`;
  patch(
    host,
    html`<div class="cart-layout">
      <section aria-labelledby="lines-title">
        <h2 id="lines-title" class="visually-hidden">Items</h2>
        <ul class="lines lines--page" role="list">${lines.map((l) => lineItem(l))}</ul>
        <p class="cart-continue"><a href="${url('shop/')}">← Keep browsing</a></p>
      </section>
      <aside class="summary" aria-labelledby="summary-title">
        <h2 id="summary-title">Order summary</h2>
        ${shippingMeter(t)}
        <dl class="summary-rows">
          <div><dt>Subtotal</dt><dd>${money(t.subtotal)}</dd></div>
          <div><dt>Standard shipping</dt><dd>${t.shipping === 0 ? 'Free' : money(t.shipping)}</dd></div>
          <div class="summary-rows__total"><dt>Total</dt><dd data-testid="cart-total">${money(t.total)}</dd></div>
        </dl>
        <p class="summary__note">Prices include VAT. Express shipping and studio pickup can be chosen at checkout (${money(SHIPPING.express.price)} / free).</p>
        <a class="btn btn--accent btn--block btn--lg" href="${url('checkout/')}">Go to checkout</a>
      </aside>
    </div>`,
    () => focusAfterRemoval($('.lines', host), title),
  );
}

render();
cart.subscribe(render);
