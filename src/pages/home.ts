import { errorState, onNetworkChange, slowNotice } from '../components/async-state.ts';
import { boot } from '../components/boot.ts';
import { productCard, skeletonCards, wireCardTransitions } from '../components/product-card.ts';
import { CURRENT_FIRING } from '../data/catalog.ts';
import { api, watchSlow } from '../lib/api.ts';
import { $ } from '../lib/dom.ts';

boot();

const list = $('[data-featured]')!;
const status = $('[data-featured-status]')!;
wireCardTransitions(list);

let controller: AbortController | undefined;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  list.setAttribute('aria-busy', 'true');
  list.hidden = false;
  status.innerHTML = '';
  if (!list.querySelector('.card--skeleton')) list.innerHTML = String(skeletonCards(4));
  try {
    const all = await watchSlow(api.listProducts(signal), () => (status.innerHTML = String(slowNotice('the latest firing'))));
    const fresh = all
      .filter((p) => p.firing.batch === CURRENT_FIRING && p.stock > 0)
      .sort((a, b) => b.featured - a.featured)
      .slice(0, 4);
    status.innerHTML = '';
    list.innerHTML = String(fresh.map((p) => productCard(p)).join(''));
  } catch (err) {
    if (signal.aborted) return;
    list.hidden = true;
    status.innerHTML = String(errorState(err, 'The latest firing didn’t load'));
    status.querySelector('[data-retry]')?.addEventListener('click', load);
  } finally {
    if (!signal.aborted) list.removeAttribute('aria-busy');
  }
}

load();
onNetworkChange(load);
