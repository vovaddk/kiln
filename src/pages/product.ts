/**
 * Product page. Static data renders synchronously (this module is
 * render-blocking, see product/index.html) so the gallery hero is in the first
 * frame for the view transition; live stock is fetched afterwards.
 */
import { errorState, onNetworkChange, slowNotice } from '../components/async-state.ts';
import { boot, openCartDrawer } from '../components/boot.ts';
import { galleryMarkup, initGallery, updateGalleryGlaze } from '../components/gallery.ts';
import { productCard, stockBadge, wireCardTransitions } from '../components/product-card.ts';
import {
  type GlazeId,
  type Product,
  getCategory,
  getGlaze,
  getProduct,
  priceFor,
  products,
  SOLD_OUT,
  totalStock,
  variantKey,
} from '../data/catalog.ts';
import { announce } from '../lib/announce.ts';
import { api, type Inventory, watchSlow } from '../lib/api.ts';
import { cart } from '../lib/cart.ts';
import { $, $$, html, patch, raw, url } from '../lib/dom.ts';
import { longDate, money } from '../lib/format.ts';
import { icon } from '../lib/icons.ts';
import { enhanceForm } from '../lib/validation.ts';

boot();

const main = $('[data-product-slug]')!;
const root = $('[data-product-root]')!;

function slugFromLocation(): string {
  const fromBuild = main.dataset.productSlug;
  if (fromBuild) return fromBuild;
  const m = /\/product\/([a-z0-9-]+)\/?$/.exec(location.pathname);
  return m?.[1] ?? new URLSearchParams(location.search).get('p') ?? '';
}

const product = getProduct(slugFromLocation());

if (!product) renderNotFound();
else renderProduct(product);

/* ------------------------------------------------------------------ */

function renderNotFound() {
  document.title = 'Piece not found · Kiln ceramics studio';
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
  root.innerHTML = String(html`<div class="state state--page">
    <h1>This piece isn’t on the shelf</h1>
    <p>It may have sold out and been retired, or the link has a typo. Here are a few pieces from the latest firing instead.</p>
    <div class="state__actions"><a class="btn btn--accent" href="${url('shop/')}">Browse the shop</a><a class="btn btn--ghost" href="${url()}">Go home</a></div>
  </div>`);
  showRelated(products.filter((p) => !SOLD_OUT.has(p.slug)).sort((a, b) => b.featured - a.featured).slice(0, 4), 'From the latest firing');
}

function showRelated(list: Product[], title?: string) {
  const section = $('[data-related]')!;
  const target = $('[data-related-list]', section)!;
  if (title) $('#related-title', section)!.textContent = title;
  target.innerHTML = String(html`${list.map((p) => productCard({ ...p, stock: totalStock(p) }))}`);
  section.hidden = false;
  wireCardTransitions(target);
}

/* ------------------------------------------------------------------ */

interface Selection {
  glaze: GlazeId;
  size: string;
}

function renderProduct(p: Product) {
  const params = new URLSearchParams(location.search);
  const sel: Selection = {
    glaze: (p.glazes.includes(params.get('glaze') as GlazeId) ? params.get('glaze') : p.glazes[0]) as GlazeId,
    size: p.sizes.some((s) => s.id === params.get('size')) ? params.get('size')! : p.sizes[0]!.id,
  };
  const category = getCategory(p.category)!;
  let inventory: Inventory | null = null;
  let inventoryError: unknown = null;

  document.title = `${p.name} · ${category.name} · Kiln ceramics studio`;

  root.innerHTML = String(html`
    <nav class="crumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href="${url()}">Home</a></li>
        <li><a href="${url(`shop/?cat=${p.category}`)}">${category.name}</a></li>
        <li><span aria-current="page">${p.name}</span></li>
      </ol>
    </nav>
    <div class="product">
      <div class="product__gallery">${galleryMarkup(p, getGlaze(sel.glaze)!)}</div>
      <div class="product__info">
        <div class="product__head">
          <p class="eyebrow">${category.name}</p>
          <h1>${p.name}</h1>
          <p class="product__price" data-price aria-live="polite"></p>
          <p class="product__summary">${p.summary}</p>
        </div>

        <form class="buy" data-buy novalidate>
          <fieldset class="swatch-group">
            <legend>Glaze <span class="legend-value" data-glaze-name></span></legend>
            <div class="swatches">
              ${p.glazes.map((id) => {
                const g = getGlaze(id)!;
                return html`<label class="swatch" style="--rim:${g.rim};--body:${g.body};--pool:${g.pool}" data-glaze-option="${id}">
                  <input type="radio" name="glaze" value="${id}" ${id === sel.glaze ? 'checked' : ''} aria-describedby="glaze-note-${id}" />
                  <span class="tile" aria-hidden="true"></span>
                  <span class="swatch__name">${g.name}</span>
                  <span class="visually-hidden" id="glaze-note-${id}" data-glaze-note></span>
                </label>`;
              })}
            </div>
            <p class="glaze-note" data-glaze-desc></p>
          </fieldset>

          ${p.sizes.length > 1
            ? html`<fieldset class="swatch-group">
                <legend>Size</legend>
                <div class="size-pills">
                  ${p.sizes.map(
                    (s) => html`<label class="size-pill" data-size-option="${s.id}">
                      <input type="radio" name="size" value="${s.id}" ${s.id === sel.size ? 'checked' : ''} aria-describedby="size-note-${s.id}" />
                      <span>${s.label}</span><small>${s.detail}${s.priceDelta ? ` · +${money(s.priceDelta)}` : ''}</small>
                      <span class="visually-hidden" id="size-note-${s.id}" data-size-note></span>
                    </label>`,
                  )}
                </div>
              </fieldset>`
            : html`<p class="size-single"><span class="field-label">Size</span> ${p.sizes[0]!.label === 'One size' ? p.dimensions : `${p.sizes[0]!.label}, ${p.sizes[0]!.detail}`}</p>`}

          <div class="stock-line" data-stock aria-live="polite"></div>
          <div class="buy__actions" data-actions></div>
        </form>
        <div data-notify-slot></div>

        <ul class="perks" role="list">
          <li>${raw(icon.truck)}<span>Free standard shipping over €120. Packed in recycled paper, never plastic.</span></li>
          <li>${raw(icon.flame)}<span>${p.firing.cone}, ${p.firing.atmosphere.toLowerCase()} · firing №${String(p.firing.batch).padStart(3, '0')}, ${longDate(p.firedOn)}</span></li>
        </ul>

        <div class="accordion">
          <details name="info" open><summary>The story</summary><div class="accordion__body"><p>${p.story}</p></div></details>
          <details name="info"><summary>Size &amp; dimensions</summary><div class="accordion__body"><p>${p.dimensions}</p></div></details>
          <details name="info"><summary>Care</summary><div class="accordion__body"><p>${p.care} Stoneware is fired to vitrification, so it won’t absorb water or stains. Avoid sudden temperature shocks such as straight from the freezer into a hot oven.</p></div></details>
          <details name="info"><summary>Every piece is different</summary><div class="accordion__body"><p>Glaze moves in the kiln. Yours will match the photos in colour and form, but the drips, speckles and the line where the glaze stops are unique to your piece.</p></div></details>
        </div>
      </div>
    </div>`);

  const form = $('[data-buy]', root) as HTMLFormElement;
  const gallery = $('[data-gallery]', root)!;
  initGallery(gallery, p, () => getGlaze(sel.glaze)!);

  const stockOf = (glaze: GlazeId, size: string) => inventory?.[variantKey(p.slug, glaze, size)] ?? null;

  /* ---------- live UI for the current selection ---------- */

  function update() {
    const glaze = getGlaze(sel.glaze)!;
    const price = priceFor(p, sel.size);
    $('[data-price]', root)!.textContent = money(price);
    $('[data-glaze-name]', root)!.textContent = glaze.name;
    $('[data-glaze-desc]', root)!.textContent = glaze.note;

    // Mark variants that are out of stock (only once stock is known).
    for (const label of $$('[data-glaze-option]', root)) {
      const s = stockOf(label.dataset.glazeOption as GlazeId, sel.size);
      label.dataset.out = String(s === 0);
      $('[data-glaze-note]', label)!.textContent = s === 0 ? 'out of stock in this size' : '';
    }
    for (const label of $$('[data-size-option]', root)) {
      const s = stockOf(sel.glaze, label.dataset.sizeOption!);
      label.dataset.out = String(s === 0);
      $('[data-size-note]', label)!.textContent = s === 0 ? 'out of stock in this glaze' : '';
    }

    const stockEl = $('[data-stock]', root)!;
    const actions = $('[data-actions]', root)!;
    const notifySlot = $('[data-notify-slot]', root)!;
    const variantName = `${glaze.name}${p.sizes.length > 1 ? ` · ${p.sizes.find((s) => s.id === sel.size)!.label}` : ''}`;

    if (inventoryError) {
      stockEl.innerHTML = String(errorState(inventoryError, 'Couldn’t check stock'));
      stockEl.querySelector('[data-retry]')?.addEventListener('click', () => loadInventory(true));
      patch(actions, html`<button class="btn btn--accent btn--lg btn--block" type="button" disabled>Add to cart</button>`);
      notifySlot.innerHTML = '';
      return;
    }

    if (!inventory) {
      stockEl.innerHTML = String(html`<p class="stock stock--loading"><span class="skeleton skeleton-line" style="--w: 11rem"></span><span class="visually-hidden">Checking stock…</span></p>`);
      patch(actions, html`<button class="btn btn--accent btn--lg btn--block" type="button" disabled aria-describedby="checking">Checking stock…</button><span id="checking" hidden>Stock is loading</span>`);
      notifySlot.innerHTML = '';
      return;
    }

    const stock = stockOf(sel.glaze, sel.size) ?? 0;
    const inCart = cart.qtyOf({ slug: p.slug, glaze: sel.glaze, size: sel.size });
    const available = Math.max(0, stock - inCart);
    const allSold = Object.values(inventory).every((n) => n === 0);

    if (stock === 0) {
      stockEl.innerHTML = String(html`<p class="stock stock--out">${raw(icon.alert)}<span>${allSold ? 'Sold out in every glaze. We fire again on 13 December.' : `Out of stock in ${variantName}.`}</span></p>${
        allSold ? '' : html`<p class="stock-hint">Try another glaze or size above, or get an email when this one is back.</p>`
      }`);
      patch(actions, stockBadge(0));
      renderNotify(notifySlot, allSold ? p.name : `${p.name} in ${variantName}`);
      return;
    }

    notifySlot.innerHTML = '';
    stockEl.innerHTML = String(
      stock <= 3
        ? html`<p class="stock stock--low">${raw(icon.flame)}<span>Only ${stock} left in ${variantName}</span></p>`
        : html`<p class="stock stock--ok">${raw(icon.check)}<span>In stock, ships in 2 working days</span></p>`,
    );

    if (available === 0) {
      patch(actions, html`<p class="notice notice--ok">${raw(icon.check)}<span>All ${stock} in this glaze are already in your cart.</span></p>
        <button class="btn btn--ghost btn--lg btn--block" type="button" data-view-cart data-fkey="add">View cart</button>`);
      return;
    }

    patch(actions, html`
      <div class="buy__qty">
        <label class="field-label" for="qty">Quantity</label>
        <div class="stepper">
          <button type="button" data-step="-1" aria-label="One fewer" data-fkey="dec">${raw(icon.minus)}</button>
          <input id="qty" name="qty" type="number" inputmode="numeric" min="1" max="${available}" value="1" />
          <button type="button" data-step="1" aria-label="One more" data-fkey="inc" ${available <= 1 ? 'disabled' : ''}>${raw(icon.plus)}</button>
        </div>
      </div>
      <button class="btn btn--accent btn--lg buy__add" type="submit" data-add data-fkey="add">${raw(icon.bag)}<span>Add to cart · ${money(price)}</span></button>
      ${inCart ? html`<p class="buy__incart">${inCart} already in your cart</p>` : ''}`);
  }

  function syncUrl() {
    const params = new URLSearchParams(location.search);
    params.set('glaze', sel.glaze);
    if (p.sizes.length > 1) params.set('size', sel.size);
    history.replaceState(null, '', `${location.pathname}?${params}`);
  }

  form.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'glaze') {
      sel.glaze = t.value as GlazeId;
      updateGalleryGlaze(gallery, p, getGlaze(sel.glaze)!);
      syncUrl();
      update();
    } else if (t.name === 'size') {
      sel.size = t.value;
      syncUrl();
      update();
    } else if (t.name === 'qty') {
      const max = Number(t.max);
      t.value = String(Math.max(1, Math.min(max, Math.floor(Number(t.value)) || 1)));
      updateStepper();
    }
  });

  function updateStepper() {
    const input = form.querySelector<HTMLInputElement>('#qty');
    if (!input) return;
    const n = Number(input.value);
    form.querySelector<HTMLButtonElement>('[data-step="-1"]')!.disabled = n <= 1;
    form.querySelector<HTMLButtonElement>('[data-step="1"]')!.disabled = n >= Number(input.max);
    const label = form.querySelector('[data-add] span');
    if (label) label.textContent = `Add to cart · ${money(priceFor(p, sel.size) * n)}`;
  }

  form.addEventListener('click', (e) => {
    const step = (e.target as Element).closest<HTMLButtonElement>('[data-step]');
    if (step) {
      const input = form.querySelector<HTMLInputElement>('#qty')!;
      input.value = String(Math.max(1, Math.min(Number(input.max), Number(input.value) + Number(step.dataset.step))));
      updateStepper();
      announce(`Quantity ${input.value}`);
      if (step.disabled) input.focus();
    }
    if ((e.target as Element).closest('[data-view-cart]')) openCartDrawer();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!inventory) return;
    const qty = Number(form.querySelector<HTMLInputElement>('#qty')?.value ?? 1);
    const added = cart.add({ slug: p.slug, glaze: sel.glaze, size: sel.size, qty });
    if (added > 0) {
      announce(`Added ${added} × ${p.name} (${getGlaze(sel.glaze)!.name}) to your cart`);
      openCartDrawer();
    } else {
      announce('No more of this piece is available', { visual: true });
    }
  });

  cart.subscribe(update);

  /* ---------- stock ---------- */

  let controller: AbortController | undefined;
  async function loadInventory(focusAfter = false) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    inventory = null;
    inventoryError = null;
    update();
    try {
      inventory = await watchSlow(api.getInventory(p.slug, signal), () => {
        const el = $('[data-stock]', root);
        if (el && !inventory) el.innerHTML = String(slowNotice('stock'));
      });
    } catch (err) {
      if (signal.aborted) return;
      inventoryError = err;
    }
    update();
    if (focusAfter) ($('[data-add]', root) ?? $('[data-retry]', root) ?? $('[data-stock]', root))?.focus();
  }

  update();
  loadInventory();
  onNetworkChange(() => loadInventory());

  /* ---------- related ---------- */

  const related = products
    .filter((x) => x.slug !== p.slug)
    .map((x) => ({ x, score: (x.category === p.category ? 3 : 0) + x.glazes.filter((g) => p.glazes.includes(g)).length + (x.firing.batch === p.firing.batch ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || b.x.featured - a.x.featured)
    .slice(0, 4)
    .map(({ x }) => x);
  showRelated(related);
  ($('[data-related-more]') as HTMLAnchorElement).href = url(`shop/?cat=${p.category}`);
}

/* ------------------------------------------------------------------ */

const NOTIFY_KEY = 'kiln:notify';

function renderNotify(slot: HTMLElement, what: string) {
  let saved: string | null = null;
  try {
    saved = (JSON.parse(localStorage.getItem(NOTIFY_KEY) ?? '{}') as Record<string, string>)[what] ?? null;
  } catch {
    /* ignore */
  }
  if (saved) {
    slot.innerHTML = String(html`<div class="notice notice--ok notify-done">${raw(icon.bell)}<div><h3>You’re on the list</h3><p>We’ll email ${saved} when ${what} is back from the kiln.</p></div></div>`);
    return;
  }
  slot.innerHTML = String(html`<form class="notify" data-notify novalidate aria-labelledby="notify-title">
    <h2 id="notify-title" class="notify__title">${raw(icon.bell)} Notify me when it’s back</h2>
    <p class="muted">One email when ${what} comes out of the kiln. Nothing else.</p>
    <div class="inline-form">
      <div class="field">
        <label for="notify-email">Email address</label>
        <input class="input" id="notify-email" name="email" type="email" autocomplete="email" required data-error="notify-email-error" placeholder="you@example.com" />
        <p class="field-error" id="notify-email-error"></p>
      </div>
      <button class="btn" type="submit">Notify me</button>
    </div>
    <div data-notify-status></div>
  </form>`);
  const form = slot.querySelector<HTMLFormElement>('[data-notify]')!;
  enhanceForm(form, {
    async onSubmit(data) {
      const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
      const status = form.querySelector<HTMLElement>('[data-notify-status]')!;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = 'Saving…';
      try {
        const { email } = await api.subscribe(String(data.get('email')));
        const all = JSON.parse(localStorage.getItem(NOTIFY_KEY) ?? '{}') as Record<string, string>;
        all[what] = email;
        localStorage.setItem(NOTIFY_KEY, JSON.stringify(all));
        renderNotify(slot, what);
        const done = slot.querySelector<HTMLElement>('.notify-done h3');
        if (done) {
          done.tabIndex = -1;
          done.focus();
        }
      } catch (err) {
        status.innerHTML = String(errorState(err, 'Couldn’t save your email'));
        status.querySelector('[data-retry]')?.addEventListener('click', () => form.requestSubmit());
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.textContent = 'Notify me';
      }
    },
  });
}
