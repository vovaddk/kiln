import { CURRENT_FIRING, getCategory, getGlaze, type Glaze } from '../data/catalog.ts';
import type { ProductSummary } from '../lib/api.ts';
import { html, productUrl, raw, type SafeHtml } from '../lib/dom.ts';
import { money } from '../lib/format.ts';
import { productArt } from '../lib/vessel.ts';

export function stockBadge(stock: number): SafeHtml | '' {
  if (stock === 0) return html`<span class="badge badge--out">Sold out</span>`;
  if (stock <= 3) return html`<span class="badge badge--low">Only ${stock} left</span>`;
  return '';
}

export interface CardOptions {
  heading?: 'h2' | 'h3';
  /** Preferred glaze for the image, e.g. when the catalogue is filtered by colour. */
  glaze?: string | null;
}

export function productCard(p: ProductSummary, { heading = 'h3', glaze }: CardOptions = {}): SafeHtml {
  const shown: Glaze = getGlaze(glaze && p.glazes.includes(glaze as never) ? glaze : p.glazes[0]!)!;
  const from = p.sizes.length > 1;
  // From a colour-filtered list, open the product in that colour.
  const href = productUrl(p.slug) + (glaze && shown.id === glaze ? `?glaze=${glaze}` : '');
  const isNew = p.firing.batch === CURRENT_FIRING;
  const H = raw(heading);
  return html`<li>
    <article class="card" data-slug="${p.slug}">
      <div class="card__media" data-vt-source>
        ${raw(productArt({ product: p, glaze: shown, label: '' }))}
      </div>
      <div class="card__badges">${isNew && p.stock > 0 ? html`<span class="badge badge--new">Firing ${CURRENT_FIRING}</span>` : ''}${stockBadge(p.stock)}</div>
      <${H} class="card__title"><a href="${href}">${p.name}</a></${H}>
      <div class="card__meta">
        <span>${getCategory(p.category)?.name}</span>
        <span class="visually-hidden">${p.glazes.length} glazes: ${p.glazes.map((g) => getGlaze(g)?.name).join(', ')}</span>
        <ul class="dots" aria-hidden="true">
          ${p.glazes.map((g) => {
            const gl = getGlaze(g)!;
            return html`<li style="--rim:${gl.rim};--body:${gl.body};--pool:${gl.pool}"></li>`;
          })}
        </ul>
        <p class="card__summary">${p.summary}</p>
      </div>
      <p class="card__price">${from ? html`<span class="from">from</span>` : ''}<span>${money(p.price)}</span></p>
    </article>
  </li>`;
}

export function skeletonCards(n: number): SafeHtml {
  return html`${Array.from(
    { length: n },
    () => html`<li aria-hidden="true">
      <div class="card card--skeleton">
        <div class="card__media skeleton"></div>
        <div class="skeleton skeleton-line" style="--w:70%;height:1.4em"></div>
        <div class="skeleton skeleton-line" style="--w:50%"></div>
        <div class="skeleton skeleton-line" style="--w:25%"></div>
      </div>
    </li>`,
  )}`;
}

/**
 * Cross-document view transition: name only the clicked card's image "vessel",
 * so it morphs into the product page hero, which carries the same name.
 */
export function wireCardTransitions(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    const card = (e.target as Element).closest('.card');
    const media = card?.querySelector<HTMLElement>('[data-vt-source]');
    if (!media) return;
    root.querySelectorAll<HTMLElement>('[data-vt-source]').forEach((m) => (m.style.viewTransitionName = ''));
    media.style.viewTransitionName = 'vessel';
  });
  // Coming back via bfcache: clear the name so it can't clash on the next click.
  addEventListener('pageshow', () => root.querySelectorAll<HTMLElement>('[data-vt-source]').forEach((m) => (m.style.viewTransitionName = '')));
}
