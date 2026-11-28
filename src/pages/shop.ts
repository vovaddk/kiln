/**
 * Catalogue: filters, sort, view and "load more" all live in the URL, so any
 * state can be bookmarked, shared, reloaded or reached with the back button.
 */
import { errorState, onNetworkChange, slowNotice } from '../components/async-state.ts';
import { boot, setupDialog } from '../components/boot.ts';
import { productCard, skeletonCards, wireCardTransitions } from '../components/product-card.ts';
import {
  type CategoryId,
  type GlazeId,
  PRICE_MAX,
  PRICE_MIN,
  categories,
  getCategory,
  getGlaze,
  glazes,
} from '../data/catalog.ts';
import { announce } from '../lib/announce.ts';
import { api, type ProductSummary, watchSlow } from '../lib/api.ts';
import { $, $$, html, patch } from '../lib/dom.ts';
import { money, plural } from '../lib/format.ts';

boot();

/* ---------------- state <-> URL ---------------- */

const SORTS = ['featured', 'newest', 'price-asc', 'price-desc', 'name'] as const;
type Sort = (typeof SORTS)[number];
const PAGE_SIZE = 9;

interface State {
  q: string;
  cat: CategoryId[];
  glaze: GlazeId[];
  min: number;
  max: number;
  stock: boolean;
  sort: Sort;
  view: 'grid' | 'list';
  page: number;
}

const DEFAULTS: State = { q: '', cat: [], glaze: [], min: PRICE_MIN, max: PRICE_MAX, stock: false, sort: 'featured', view: 'grid', page: 1 };
const catIds = new Set<string>(categories.map((c) => c.id));
const glazeIds = new Set<string>(glazes.map((g) => g.id));

const clampPrice = (n: number, fallback: number) => (Number.isFinite(n) ? Math.min(PRICE_MAX, Math.max(PRICE_MIN, Math.round(n))) : fallback);

function parse(search: string): State {
  const p = new URLSearchParams(search);
  const list = (key: string, allowed: Set<string>) =>
    [...new Set((p.get(key) ?? '').split(',').map((s) => s.trim()).filter((s) => allowed.has(s)))];
  let min = clampPrice(Number(p.get('min') ?? PRICE_MIN), PRICE_MIN);
  let max = clampPrice(Number(p.get('max') ?? PRICE_MAX), PRICE_MAX);
  if (min > max) [min, max] = [max, min];
  const sort = (SORTS as readonly string[]).includes(p.get('sort') ?? '') ? (p.get('sort') as Sort) : 'featured';
  return {
    q: (p.get('q') ?? '').slice(0, 80),
    cat: list('cat', catIds) as CategoryId[],
    glaze: list('glaze', glazeIds) as GlazeId[],
    min,
    max,
    stock: p.get('stock') === '1',
    sort,
    view: p.get('view') === 'list' ? 'list' : 'grid',
    page: Math.max(1, Math.min(20, Math.floor(Number(p.get('page')) || 1))),
  };
}

function serialize(s: State): string {
  const p = new URLSearchParams();
  if (s.q) p.set('q', s.q);
  if (s.cat.length) p.set('cat', s.cat.join(','));
  if (s.glaze.length) p.set('glaze', s.glaze.join(','));
  if (s.min !== DEFAULTS.min) p.set('min', String(s.min));
  if (s.max !== DEFAULTS.max) p.set('max', String(s.max));
  if (s.stock) p.set('stock', '1');
  if (s.sort !== DEFAULTS.sort) p.set('sort', s.sort);
  if (s.view !== DEFAULTS.view) p.set('view', s.view);
  if (s.page > 1) p.set('page', String(s.page));
  const qs = p.toString().replaceAll('%2C', ',');
  return qs ? `?${qs}` : location.pathname;
}

let state = parse(location.search);

function commit(next: State, mode: 'push' | 'replace' = 'push') {
  state = next;
  const target = serialize(state);
  if (target !== (location.search || location.pathname)) history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', target);
  render();
}

/* ---------------- elements ---------------- */

const form = $('[data-filters]') as HTMLFormElement;
const aside = $('[data-filters-home]')!;
const dialog = $('#filters-dialog') as HTMLDialogElement;
const dialogBody = $('[data-filters-dialog-body]', dialog)!;
const grid = $('[data-results]')!;
const status = $('[data-results-status]')!;
const countEl = $('[data-result-count]')!;
const chips = $('[data-active-filters]')!;
const more = $('[data-load-more]')!;
const range = $('[data-range]')!;
const minInput = $('#f-min') as HTMLInputElement;
const maxInput = $('#f-max') as HTMLInputElement;
const sortSelect = $('[data-sort]') as HTMLSelectElement;

wireCardTransitions(grid);

/* ---------------- static filter controls ---------------- */

$('[data-glaze-options]')!.innerHTML = String(
  html`${glazes.map(
    (g) => html`<label class="swatch" style="--rim:${g.rim};--body:${g.body};--pool:${g.pool}">
      <input type="checkbox" name="glaze" value="${g.id}" />
      <span class="tile" aria-hidden="true"></span>
      <span class="swatch__name">${g.name}</span>
    </label>`,
  )}`,
);

for (const input of [minInput, maxInput]) {
  input.min = String(PRICE_MIN);
  input.max = String(PRICE_MAX);
}
range.style.setProperty('--min', String(PRICE_MIN));
range.style.setProperty('--max', String(PRICE_MAX));

function paintRange(min: number, max: number) {
  range.style.setProperty('--lo', String(min));
  range.style.setProperty('--hi', String(max));
  $('[data-min-out]', range)!.textContent = money(min);
  $('[data-max-out]', range)!.textContent = max >= PRICE_MAX ? `${money(max)}+` : money(max);
  minInput.setAttribute('aria-valuetext', money(min));
  maxInput.setAttribute('aria-valuetext', max >= PRICE_MAX ? `${money(max)} or more` : money(max));
}

function applyToForm(s: State) {
  (form.elements.namedItem('q') as HTMLInputElement).value = s.q;
  for (const el of $$<HTMLInputElement>('input[name="cat"]', form)) el.checked = s.cat.includes(el.value as CategoryId);
  for (const el of $$<HTMLInputElement>('input[name="glaze"]', form)) el.checked = s.glaze.includes(el.value as GlazeId);
  minInput.value = String(s.min);
  maxInput.value = String(s.max);
  paintRange(s.min, s.max);
  (form.elements.namedItem('stock') as HTMLInputElement).checked = s.stock;
  sortSelect.value = s.sort;
  for (const el of $$<HTMLInputElement>('input[name="view"]')) el.checked = el.value === s.view;
}

function readForm(): State {
  const data = new FormData(form);
  let min = Number(minInput.value);
  let max = Number(maxInput.value);
  if (min > max) [min, max] = [max, min];
  return {
    q: String(data.get('q') ?? '').trim().slice(0, 80),
    cat: data.getAll('cat').map(String) as CategoryId[],
    glaze: data.getAll('glaze').map(String) as GlazeId[],
    min,
    max,
    stock: data.get('stock') === '1',
    sort: sortSelect.value as Sort,
    view: ($$<HTMLInputElement>('input[name="view"]').find((el) => el.checked)?.value as State['view']) ?? 'grid',
    page: 1,
  };
}

/* ---------------- filtering ---------------- */

let products: ProductSummary[] | null = null;

function matches(p: ProductSummary, s: State, ignore?: 'cat'): boolean {
  if (s.q) {
    const hay = [p.name, p.summary, getCategory(p.category)?.name, ...p.glazes.map((g) => getGlaze(g)?.name)].join(' ').toLowerCase();
    if (!s.q.toLowerCase().split(/\s+/).every((word) => hay.includes(word))) return false;
  }
  if (ignore !== 'cat' && s.cat.length && !s.cat.includes(p.category)) return false;
  if (s.glaze.length && !p.glazes.some((g) => s.glaze.includes(g))) return false;
  if (p.price < s.min || (s.max < PRICE_MAX && p.price > s.max)) return false;
  if (s.stock && p.stock === 0) return false;
  return true;
}

function sorted(list: ProductSummary[], sort: Sort): ProductSummary[] {
  const out = [...list];
  switch (sort) {
    case 'newest':
      return out.sort((a, b) => b.firedOn.localeCompare(a.firedOn) || b.featured - a.featured);
    case 'price-asc':
      return out.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
    case 'price-desc':
      return out.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
    case 'name':
      return out.sort((a, b) => a.name.localeCompare(b.name));
    default:
      // Sold-out pieces sink to the bottom of the featured order.
      return out.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || b.featured - a.featured);
  }
}

/* ---------------- rendering ---------------- */

function renderCategoryOptions() {
  const host = $('[data-category-options]')!;
  const items = categories.map((c) => {
    const count = products ? products.filter((p) => p.category === c.id && matches(p, state, 'cat')).length : null;
    return html`<label class="check"><input type="checkbox" name="cat" value="${c.id}" ${state.cat.includes(c.id) ? 'checked' : ''} data-fkey="cat-${c.id}" /><span>${c.name}</span>${
      count === null ? '' : html`<span class="count" aria-label="${plural(count, 'piece')}">${count}</span>`
    }</label>`;
  });
  patch(host, html`${items}`);
}

interface Chip {
  label: string;
  remove: (s: State) => State;
}

function activeChips(s: State): Chip[] {
  const out: Chip[] = [];
  if (s.q) out.push({ label: `“${s.q}”`, remove: (x) => ({ ...x, q: '' }) });
  for (const c of s.cat) out.push({ label: getCategory(c)!.name, remove: (x) => ({ ...x, cat: x.cat.filter((y) => y !== c) }) });
  for (const g of s.glaze) out.push({ label: getGlaze(g)!.name, remove: (x) => ({ ...x, glaze: x.glaze.filter((y) => y !== g) }) });
  if (s.min !== PRICE_MIN || s.max !== PRICE_MAX)
    out.push({ label: `${money(s.min)}–${s.max >= PRICE_MAX ? `${money(PRICE_MAX)}+` : money(s.max)}`, remove: (x) => ({ ...x, min: PRICE_MIN, max: PRICE_MAX }) });
  if (s.stock) out.push({ label: 'In stock', remove: (x) => ({ ...x, stock: false }) });
  return out;
}

let currentChips: Chip[] = [];

function renderChips() {
  currentChips = activeChips(state);
  chips.hidden = currentChips.length === 0;
  patch(
    chips,
    html`${currentChips.map(
      (c, i) => html`<li class="chip">${c.label}<button type="button" data-chip="${i}" data-fkey="chip-${i}" aria-label="Remove filter: ${c.label}">×</button></li>`,
    )}${currentChips.length > 1 ? html`<li><button type="button" class="btn btn--quiet" data-clear-filters data-fkey="chip-clear">Clear all</button></li>` : ''}`,
    () => (chips.querySelector<HTMLElement>('[data-chip]') ?? $('#results-title')) as HTMLElement,
  );
  const n = currentChips.length;
  $('[data-filter-count]')!.textContent = n ? `(${n})` : '';
}

function renderHeading() {
  const single = state.cat.length === 1 ? getCategory(state.cat[0]!) : undefined;
  const title = single ? single.name : 'Shop everything';
  $('[data-shop-title]')!.textContent = title;
  $('[data-crumb-current]')!.textContent = single ? single.name : 'Shop';
  $('[data-shop-intro]')!.textContent = single
    ? single.blurb
    : 'Every piece currently out of the kiln, from the smallest dip dish to the amphora.';
  document.title = `${single ? single.name : 'Shop all stoneware'} · Kiln ceramics studio`;
}

function emptyState() {
  const chipsNow = activeChips(state);
  return html`<div class="state">
    <svg class="state__art" viewBox="0 0 200 140" aria-hidden="true"><ellipse cx="100" cy="120" rx="80" ry="10" fill="currentColor" opacity=".12"/><path d="M60 118c-4-26 8-44 14-54h52c6 10 18 28 14 54Z" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 6" opacity=".55"/><circle cx="136" cy="44" r="16" fill="none" stroke="currentColor" stroke-width="2" opacity=".55"/><path d="m147 56 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>
    <h2>Nothing on the shelf matches</h2>
    <p>${state.q ? html`We don’t make anything called “${state.q}” yet. ` : ''}Try removing a filter, or browse everything from the latest firing.</p>
    <div class="state__actions">
      ${chipsNow.length ? html`<button class="btn btn--accent" type="button" data-clear-filters>Clear all filters</button>` : ''}
      <a class="btn btn--ghost" href="${import.meta.env.BASE_URL}shop/?sort=newest">See the newest pieces</a>
    </div>
  </div>`;
}

let lastRenderedCount = 0;

function render({ appended = false } = {}) {
  renderHeading();
  renderChips();
  if (!products) return;
  renderCategoryOptions();

  const filtered = sorted(products.filter((p) => matches(p, state)), state.sort);
  const visible = filtered.slice(0, state.page * PAGE_SIZE);
  const primaryGlaze = state.glaze[0] ?? null;

  grid.dataset.view = state.view;
  grid.removeAttribute('aria-busy');
  status.innerHTML = '';

  if (!filtered.length) {
    grid.innerHTML = '';
    grid.hidden = true;
    status.innerHTML = String(emptyState());
    more.hidden = true;
  } else {
    grid.hidden = false;
    grid.innerHTML = String(html`${visible.map((p) => productCard(p, { glaze: primaryGlaze, heading: 'h3' }))}`);
    more.hidden = visible.length >= filtered.length;
    $('[data-shown-count]', more)!.textContent = `Showing ${visible.length} of ${filtered.length} pieces`;
    ($('[data-shown-bar]', more) as HTMLElement).style.inlineSize = `${(visible.length / filtered.length) * 100}%`;
    const remaining = filtered.length - visible.length;
    $('[data-more]', more)!.textContent = `Show ${Math.min(PAGE_SIZE, remaining)} more`;
  }

  // "Showing 9 of 24" lives next to the "Show more" button; the toolbar just counts matches.
  countEl.textContent = filtered.length ? plural(filtered.length, 'piece') : 'No pieces match';
  $('[data-show-results]')!.textContent = filtered.length ? `Show ${plural(filtered.length, 'piece')}` : 'No matches, adjust filters';

  if (appended) {
    // Move focus to the first newly revealed product so keyboard users continue from there.
    const firstNew = grid.querySelectorAll<HTMLAnchorElement>('.card__title a')[lastRenderedCount];
    firstNew?.focus();
    announce(`${visible.length - lastRenderedCount} more pieces loaded`);
  }
  lastRenderedCount = visible.length;
}

/* ---------------- loading ---------------- */

let controller: AbortController | undefined;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  products = null;
  grid.hidden = false;
  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = String(skeletonCards(6));
  status.innerHTML = '';
  more.hidden = true;
  countEl.textContent = 'Loading pieces…';
  try {
    products = await watchSlow(api.listProducts(signal), () => {
      status.innerHTML = String(slowNotice());
    });
    render();
  } catch (err) {
    if (signal.aborted) return;
    grid.hidden = true;
    grid.removeAttribute('aria-busy');
    countEl.textContent = 'Couldn’t load pieces';
    status.innerHTML = String(errorState(err, 'The shelves didn’t load'));
    status.querySelector('[data-retry]')?.addEventListener('click', () => {
      status.focus();
      load();
    });
  }
}

/* ---------------- events ---------------- */

let typing: ReturnType<typeof setTimeout> | undefined;

form.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.type === 'range') {
    // Keep thumbs from crossing and repaint live; results update on `change`.
    if (t === minInput && Number(minInput.value) > Number(maxInput.value) - 5) minInput.value = String(Number(maxInput.value) - 5);
    if (t === maxInput && Number(maxInput.value) < Number(minInput.value) + 5) maxInput.value = String(Number(minInput.value) + 5);
    paintRange(Number(minInput.value), Number(maxInput.value));
    return;
  }
  if (t.name === 'q') {
    clearTimeout(typing);
    typing = setTimeout(() => commit({ ...readForm(), view: state.view, sort: state.sort }, 'replace'), 280);
  }
});

form.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.name === 'q') return;
  commit(readForm());
});

// Sort and layout controls live in the toolbar but belong to the form via form="filters";
// events bubble through the DOM, not the form owner, so they need their own listeners.
sortSelect.addEventListener('change', () => commit({ ...state, sort: sortSelect.value as Sort, page: 1 }));
for (const radio of $$<HTMLInputElement>('input[name="view"]')) {
  radio.addEventListener('change', () => commit({ ...state, view: radio.value as State['view'] }, 'replace'));
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(typing);
  commit(readForm(), 'replace');
});

document.addEventListener('click', (e) => {
  const target = e.target as Element;
  const chip = target.closest<HTMLElement>('[data-chip]');
  if (chip) {
    const c = currentChips[Number(chip.dataset.chip)];
    if (c) {
      const next = { ...c.remove(state), page: 1 };
      applyToForm(next);
      commit(next);
      announce(`Filter removed: ${c.label}`);
    }
    return;
  }
  if (target.closest('[data-clear-filters]')) {
    const next = { ...DEFAULTS, sort: state.sort, view: state.view };
    applyToForm(next);
    commit(next);
    announce('All filters cleared');
    const t = $('#results-title') as HTMLElement;
    t.tabIndex = -1;
    if (!dialog.open) t.focus();
  }
});

$('[data-more]', more)!.addEventListener('click', () => {
  state = { ...state, page: state.page + 1 };
  history.replaceState(null, '', serialize(state));
  render({ appended: true });
});

addEventListener('popstate', () => {
  state = parse(location.search);
  applyToForm(state);
  render();
});

/* ---------------- mobile filters dialog ---------------- */

setupDialog(dialog);
const wide = matchMedia('(width >= 64rem)');

$('[data-open-filters]')!.addEventListener('click', () => {
  dialogBody.append(form); // the same form, moved: its state and listeners come with it
  dialog.showModal();
});
dialog.addEventListener('close', () => aside.append(form));
wide.addEventListener('change', (e) => e.matches && dialog.open && dialog.close());

/* ---------------- start ---------------- */

applyToForm(state);
renderCategoryOptions();
render();
load();
onNetworkChange(load);
