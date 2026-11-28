import { errorState } from '../components/async-state.ts';
import { boot } from '../components/boot.ts';
import { emptyCart } from '../components/cart-ui.ts';
import { announce } from '../lib/announce.ts';
import { api } from '../lib/api.ts';
import { cart, SHIPPING, type ShippingMethod, totals } from '../lib/cart.ts';
import { $, html, raw, url } from '../lib/dom.ts';
import { money } from '../lib/format.ts';
import { productArt } from '../lib/vessel.ts';
import { enhanceForm, expiryProblem, luhn, POSTCODES } from '../lib/validation.ts';

boot();

const layout = $('[data-checkout]')!;
const empty = $('[data-checkout-empty]')!;
const form = $('[data-checkout-form]') as HTMLFormElement;
const summary = $('[data-summary]')!;
const details = $('[data-summary-details]') as HTMLDetailsElement;
const addressSet = $('[data-address]') as HTMLFieldSetElement;
const pickupNote = $('[data-pickup-note]')!;
const placeBtn = $('[data-place-order]') as HTMLButtonElement;
const submitError = $('[data-submit-error]')!;

const method = (): ShippingMethod =>
  (form.querySelector<HTMLInputElement>('input[name="shipping"]:checked')?.value as ShippingMethod) ?? 'standard';

/* ---------- summary ---------- */

function renderSummary() {
  const lines = cart.lines();
  if (!lines.length) {
    layout.hidden = true;
    empty.hidden = false;
    empty.innerHTML = String(emptyCart());
    return;
  }
  layout.hidden = false;
  empty.hidden = true;
  const t = totals(method());
  summary.innerHTML = String(html`
    <h2 class="summary__title" aria-hidden="true">Order summary</h2>
    <ul class="mini-lines" role="list">
      ${lines.map(
        (l) => html`<li class="mini-line">
          <span class="mini-line__art">${raw(productArt({ product: l.product, glaze: l.glazeInfo, label: '' }))}<span class="mini-line__qty" aria-hidden="true">${l.qty}</span></span>
          <span class="mini-line__text"><span class="mini-line__name">${l.product.name}</span><span class="mini-line__variant">${l.glazeInfo.name}${l.product.sizes.length > 1 ? ` · ${l.sizeInfo.label}` : ''} · Qty ${l.qty}</span></span>
          <span class="mini-line__price">${money(l.total)}</span>
        </li>`,
      )}
    </ul>
    <dl class="summary-rows">
      <div><dt>Subtotal</dt><dd>${money(t.subtotal)}</dd></div>
      <div><dt>${SHIPPING[method()].label}</dt><dd data-testid="summary-shipping">${t.shipping === 0 ? 'Free' : money(t.shipping)}</dd></div>
      <div class="summary-rows__total"><dt>Total</dt><dd data-testid="summary-total">${money(t.total)}</dd></div>
    </dl>
    <p class="summary__note"><a href="${url('cart/')}">Edit cart</a></p>`);
  $('[data-summary-total-toggle]')!.textContent = money(t.total);
  placeBtn.textContent = `Place order · ${money(t.total)}`;

  for (const m of Object.keys(SHIPPING) as ShippingMethod[]) {
    const opt = SHIPPING[m];
    const free = m === 'pickup' || (opt.freeOver && t.freeShipping);
    $(`[data-ship-detail="${m}"]`)!.textContent = opt.detail;
    $(`[data-ship-price="${m}"]`)!.textContent = free ? 'Free' : money(opt.price);
  }
}

// The summary is a disclosure on narrow screens and always open beside the form on wide ones.
const wide = matchMedia('(width >= 60rem)');
const syncDetails = () => (details.open = wide.matches);
wide.addEventListener('change', syncDetails);
syncDetails();

/* ---------- delivery method ---------- */

function syncDelivery() {
  const pickup = method() === 'pickup';
  // A disabled fieldset removes its controls from validation and from the submitted data.
  addressSet.disabled = pickup;
  addressSet.hidden = pickup;
  pickupNote.hidden = !pickup;
  renderSummary();
  // Address errors no longer apply once the address block is disabled.
  validator.refreshSummary(); // syncDelivery only runs after the validator is created
}
form.addEventListener('change', (e) => {
  if ((e.target as HTMLInputElement).name === 'shipping') {
    syncDelivery();
    announce(`${SHIPPING[method()].label} selected. Total ${money(totals(method()).total)}`);
  }
});

/* ---------- input formatting ---------- */

const ccNumber = $('#cc-number') as HTMLInputElement;
const ccExp = $('#cc-exp') as HTMLInputElement;
const country = $('#country') as HTMLSelectElement;

ccNumber.addEventListener('input', () => {
  // Reformat as "4242 4242 …" wherever the caret is, then put the caret back after the
  // same number of digits, so pasting or editing mid-field behaves.
  const caret = ccNumber.selectionStart ?? ccNumber.value.length;
  const digitsBefore = ccNumber.value.slice(0, caret).replace(/\D/g, '').length;
  const digits = ccNumber.value.replace(/\D/g, '').slice(0, 19);
  const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  if (formatted === ccNumber.value) return;
  ccNumber.value = formatted;
  let pos = 0;
  for (let seen = 0; pos < formatted.length && seen < digitsBefore; pos++) if (/\d/.test(formatted[pos]!)) seen++;
  ccNumber.setSelectionRange(pos, pos);
});

ccExp.addEventListener('input', (e) => {
  if ((e as InputEvent).inputType?.startsWith('delete')) return;
  const digits = ccExp.value.replace(/\D/g, '').slice(0, 4);
  ccExp.value = digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits.length === 2 ? `${digits} / ` : digits;
});

country.addEventListener('change', () => {
  const rule = POSTCODES[country.value];
  $('[data-postcode-hint]')!.textContent = rule ? `For example ${rule.example}.` : 'Choose a country first.';
  validator.revalidate('postcode');
});

/* ---------- validation + submit ---------- */

const validator = enhanceForm(form, {
  summary: $('[data-error-summary]'),
  rules: {
    ccnumber: (el) => {
      const digits = el.value.replace(/\D/g, '');
      if (digits.length < 12 || digits.length > 19) return 'Card numbers have 12 to 19 digits.';
      if (!luhn(digits)) return 'This card number isn’t valid. Check for a typo (the test card is 4242 4242 4242 4242).';
      return undefined;
    },
    ccexp: (el) => expiryProblem(el.value),
    postcode: (el, f) => {
      const c = (f.elements.namedItem('country') as HTMLSelectElement).value;
      const rule = POSTCODES[c];
      if (!rule) return undefined;
      return rule.pattern.test(el.value.trim()) ? undefined : `Enter a postal code like ${rule.example}.`;
    },
    name: (el) => (el.value.trim().length < 2 ? 'Enter your full name.' : undefined),
    phone: (el) => {
      if (!el.value.trim()) return undefined; // optional
      const n = el.value.replace(/\D/g, '').length;
      return n >= 7 && n <= 15 ? undefined : 'Enter a phone number with 7 to 15 digits, e.g. +380 67 123 4567.';
    },
  },
  async onSubmit(data) {
    submitError.innerHTML = '';
    placeBtn.disabled = true;
    placeBtn.setAttribute('aria-busy', 'true');
    const label = placeBtn.textContent;
    placeBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Placing order…';
    announce('Placing your order');
    try {
      const { id } = await api.submitOrder();
      const t = totals(method());
      const order = {
        id,
        placedAt: new Date().toISOString(),
        email: String(data.get('email')),
        name: String(data.get('name') ?? data.get('ccname') ?? ''),
        method: method(),
        address: method() === 'pickup' ? null : [data.get('address1'), data.get('address2'), `${data.get('postcode')} ${data.get('city')}`, country.selectedOptions[0]?.textContent].filter(Boolean).join(', '),
        lines: cart.lines().map((l) => ({ slug: l.slug, glaze: l.glaze, size: l.size, qty: l.qty, name: l.product.name, variant: l.glazeInfo.name, total: l.total })),
        totals: t,
      };
      sessionStorage.setItem('kiln:last-order', JSON.stringify(order));
      cart.clear();
      location.assign(url(`order/?id=${encodeURIComponent(id)}`));
    } catch (err) {
      placeBtn.disabled = false;
      placeBtn.removeAttribute('aria-busy');
      placeBtn.textContent = label;
      submitError.innerHTML = String(errorState(err, 'Your order wasn’t placed'));
      submitError.querySelector('[data-retry]')?.addEventListener('click', () => form.requestSubmit());
      submitError.querySelector<HTMLElement>('h3')?.setAttribute('tabindex', '-1');
      submitError.querySelector<HTMLElement>('h3')?.focus();
    }
  },
});

renderSummary();
syncDelivery();
cart.subscribe(renderSummary);

