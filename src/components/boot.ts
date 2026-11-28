/**
 * Shared behaviour for every page: theme toggle, cart badge + drawer,
 * mobile navigation drawer, the "Demo states" panel and the footer newsletter.
 */
import { products } from '../data/catalog.ts';
import { announce } from '../lib/announce.ts';
import { api, ApiError, getNetworkMode, type NetworkMode, setNetworkMode } from '../lib/api.ts';
import { cart, totals } from '../lib/cart.ts';
import { $, $$, html, patch, url } from '../lib/dom.ts';
import { money } from '../lib/format.ts';
import { enhanceForm } from '../lib/validation.ts';
import { emptyCart, focusAfterRemoval, lineItem, shippingMeter, wireLines } from './cart-ui.ts';

/* ---------------- colour scheme ---------------- */

const SCHEME_KEY = 'color-scheme';

function initTheme() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) return;
  const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const rendered = () => (meta.content === 'dark' ? 'dark' : meta.content === 'light' ? 'light' : systemDark() ? 'dark' : 'light');

  for (const btn of $$<HTMLButtonElement>('[data-theme-toggle]')) {
    btn.addEventListener('click', () => {
      const target = rendered() === 'dark' ? 'light' : 'dark';
      // Two-state toggle: choosing the system's own scheme removes the override instead of pinning it.
      const system = systemDark() ? 'dark' : 'light';
      try {
        if (target === system) localStorage.removeItem(SCHEME_KEY);
        else localStorage.setItem(SCHEME_KEY, target);
      } catch {
        /* still apply for this page */
      }
      meta.content = target === system ? 'light dark' : target;
      announce(`${target === 'dark' ? 'Dark' : 'Light'} theme`);
    });
  }
  addEventListener('storage', (e) => {
    if (e.key === SCHEME_KEY) meta.content = e.newValue ?? 'light dark';
  });
}

/* ---------------- dialogs ---------------- */

/** Light-dismiss where `closedby="any"` is unsupported (Safari): press and release outside. */
function lightDismissFallback(dialog: HTMLDialogElement) {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => (pressedOutside = outside(e)));
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e)) dialog.close();
  });
}

export function setupDialog(dialog: HTMLDialogElement) {
  lightDismissFallback(dialog);
  dialog.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-close]')) dialog.close();
  });
}

/* ---------------- cart badge + drawer ---------------- */

function renderBadge(bump = false) {
  const n = cart.count();
  for (const badge of $$('[data-cart-count]')) {
    badge.textContent = String(n);
    badge.dataset.count = String(n);
    if (bump) {
      badge.classList.remove('is-bumped');
      void badge.offsetWidth;
      badge.classList.add('is-bumped');
    }
  }
  // The accessible name comes from visible text ("Cart, 2 items"), not an aria-label that
  // would leave the visible count out of the name for speech-input users.
  for (const unit of $$('[data-cart-unit]')) unit.textContent = n === 1 ? ' item' : ' items';
}

let drawer: HTMLDialogElement | null = null;

function renderDrawer() {
  if (!drawer) return;
  const body = $('[data-drawer-body]', drawer)!;
  const foot = $('[data-drawer-foot]', drawer)!;
  const lines = cart.lines();
  const t = totals();
  const title = $('#cart-drawer-title', drawer);
  if (!lines.length) {
    patch(body, emptyCart(), () => title);
    foot.hidden = true;
    return;
  }
  foot.hidden = false;
  patch(
    body,
    html`${shippingMeter(t)}<ul class="lines" role="list">${lines.map((l) => lineItem(l, 'h2'))}</ul>`,
    () => focusAfterRemoval($('.lines', body), title),
  );
  foot.innerHTML = String(html`
    <dl class="summary-rows">
      <div><dt>Subtotal</dt><dd data-testid="drawer-subtotal">${money(t.subtotal)}</dd></div>
    </dl>
    <p class="drawer__note">Shipping is calculated at checkout.${t.freeShipping ? ' Standard shipping is on us.' : ''}</p>
    <div class="drawer__actions">
      <a class="btn btn--accent btn--block btn--lg" href="${url('checkout/')}">Checkout · ${money(t.subtotal)}</a>
      <a class="btn btn--ghost btn--block" href="${url('cart/')}">View cart</a>
    </div>`);
}

export function openCartDrawer() {
  if (!drawer) return;
  renderDrawer();
  if (!drawer.open) drawer.showModal();
}

function initCart() {
  drawer = document.querySelector<HTMLDialogElement>('#cart-drawer');
  renderBadge();
  let last = cart.count();
  cart.subscribe(() => {
    const n = cart.count();
    renderBadge(n > last);
    last = n;
    if (drawer?.open) renderDrawer();
  });
  if (!drawer) return;
  setupDialog(drawer);
  // If the element that opened the drawer was re-rendered while it was open, the browser
  // has nowhere to return focus to; land on the page's main heading instead of <body>.
  drawer.addEventListener('close', () => {
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        const h1 = document.querySelector<HTMLElement>('main h1');
        if (h1) {
          h1.tabIndex = -1;
          h1.focus({ preventScroll: true });
        }
      }
    });
  });
  wireLines($('[data-drawer-body]', drawer)!);
  for (const btn of $$('[data-open-cart]')) btn.addEventListener('click', openCartDrawer);
}

/* ---------------- mobile navigation ---------------- */

function initNav() {
  const nav = document.querySelector<HTMLDialogElement>('#nav-drawer');
  if (!nav) return;
  setupDialog(nav);
  for (const btn of $$('[data-open-nav]')) btn.addEventListener('click', () => nav.showModal());
  // Close if the viewport grows past the breakpoint where the inline nav returns.
  matchMedia('(width >= 52rem)').addEventListener('change', (e) => e.matches && nav.close());
}

/* ---------------- demo state panel ---------------- */

function initLab() {
  const lab = document.querySelector<HTMLElement>('#state-lab');
  const trigger = document.querySelector<HTMLButtonElement>('[data-lab-trigger]');
  if (!lab || !trigger) return;

  // Popover is Baseline 2025; fall back to toggling `hidden` without it.
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    lab.removeAttribute('popover');
    lab.hidden = true;
    trigger.removeAttribute('popovertarget');
    trigger.addEventListener('click', () => {
      lab.hidden = !lab.hidden;
      trigger.setAttribute('aria-expanded', String(!lab.hidden));
    });
    lab.querySelector('[data-lab-close]')?.addEventListener('click', () => {
      lab.hidden = true;
      trigger.focus();
    });
  }

  const current = getNetworkMode();
  for (const radio of $$<HTMLInputElement>('input[name="lab-network"]', lab)) {
    radio.checked = radio.value === current;
    radio.addEventListener('change', () => {
      setNetworkMode(radio.value as NetworkMode);
      announce(`Network set to ${radio.closest('label')?.querySelector('span')?.textContent ?? radio.value}`, { visual: true });
    });
  }

  lab.addEventListener('click', (e) => {
    const action = (e.target as Element).closest<HTMLElement>('[data-lab-action]')?.dataset.labAction;
    if (!action) return;
    if (action === 'fill') {
      cart.replace([
        { slug: 'morning-mug', glaze: 'celadon', size: 'l', qty: 2 },
        { slug: 'everyday-bowl', glaze: 'chalk', size: 'm', qty: 1 },
        { slug: 'bud-vase', glaze: 'saffron', size: 'one', qty: 1 },
      ]);
      announce('Demo cart filled with 4 pieces', { visual: true });
    } else if (action === 'empty') {
      cart.clear();
      announce('Cart emptied', { visual: true });
    } else if (action === 'reset') {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {
        /* ignore */
      }
      location.href = url();
    }
  });
}

/* ---------------- newsletter ---------------- */

function initNewsletter() {
  for (const form of $$<HTMLFormElement>('form[data-newsletter]')) {
    const status = form.querySelector<HTMLElement>('[data-form-status]');
    enhanceForm(form, {
      async onSubmit(data) {
        const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
        btn.setAttribute('aria-busy', 'true');
        btn.disabled = true;
        try {
          const { email } = await api.subscribe(String(data.get('email')));
          form.reset();
          if (status) status.innerHTML = String(html`<span class="ok">You're on the list. We'll write to ${email} before the next kiln opening.</span>`);
        } catch (err) {
          if (status) status.innerHTML = String(html`<span class="err">${err instanceof ApiError ? err.message : 'Something went wrong.'} Please try again.</span>`);
        } finally {
          btn.removeAttribute('aria-busy');
          btn.disabled = false;
        }
      },
    });
  }
}

/* ---------------- boot ---------------- */

let booted = false;

export function boot(): void {
  if (booted) return;
  booted = true;
  initTheme();
  initCart();
  initNav();
  initLab();
  initNewsletter();
  for (const y of $$('[data-year]')) y.textContent = String(new Date().getFullYear());
  // Expose a tiny debug hook for e2e tests and curious visitors.
  Object.assign(window, { kiln: { cart, products: products.length } });
}
