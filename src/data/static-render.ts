/**
 * Markup rendered at build time by plugins/kiln-html.ts (`<!-- @render name -->`).
 * Above-the-fold art is in the HTML from the first byte, so it never waits for JS.
 */
import { vesselGroup, productArt, seedOf } from '../lib/vessel.ts';
import { categories, getGlaze, glazes, products, type Glaze } from './catalog.ts';

const g = (id: string): Glaze => getGlaze(id)!;

function heroArt(): string {
  const moon = vesselGroup({ shape: 'moon-vase', glaze: g('celadon'), clay: 'speckled', seed: 11 }, 'h1');
  const mug = vesselGroup({ shape: 'mug', glaze: g('tenmoku'), clay: 'speckled', seed: 23 }, 'h2');
  const bud = vesselGroup({ shape: 'bud-vase', glaze: g('saffron'), clay: 'buff', seed: 5 }, 'h3');
  const bowl = vesselGroup({ shape: 'shallow-bowl', glaze: g('oxblood'), clay: 'buff', seed: 8 }, 'h4');
  return `<svg class="hero__svg" viewBox="0 0 600 660" role="img" aria-label="A celadon moon vase, a tenmoku mug, a saffron bud vase and an oxblood dish on a kiln shelf, lit by the glow of the kiln">
<defs>
  <radialGradient id="hero-glow" cx=".5" cy=".72" r=".62"><stop offset="0" style="stop-color:var(--glow-core)"/><stop offset=".5" style="stop-color:var(--glow-mid)"/><stop offset="1" style="stop-color:var(--bg-art)"/></radialGradient>
  <clipPath id="hero-arch"><path d="M40 660V300a260 260 0 0 1 520 0v360Z"/></clipPath>
  <pattern id="hero-bricks" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 .5H60M0 15.5H60M30 0V15M0 15V30M60 15V30" stroke="currentColor" stroke-opacity=".12" fill="none"/></pattern>
</defs>
<g style="color:var(--ink)"><path d="M0 660V290a300 300 0 0 1 600 0v370Z" fill="url(#hero-bricks)"/></g>
<g clip-path="url(#hero-arch)">
  <rect width="600" height="660" fill="url(#hero-glow)"/>
  <rect class="hero__flicker" width="600" height="660" fill="url(#hero-glow)" opacity=".5"/>
  <rect x="40" y="560" width="520" height="16" style="fill:var(--line-strong)"/>
  <rect x="40" y="576" width="520" height="84" style="fill:var(--bg-sunken)" opacity=".7"/>
  <g transform="translate(140 72) scale(.9)">${moon}</g>
  <g transform="translate(18 220) scale(.78)">${mug}</g>
  <g transform="translate(330 268) scale(.68)">${bud}</g>
  <g transform="translate(250 380) scale(.48)">${bowl}</g>
</g>
<path d="M40 660V300a260 260 0 0 1 520 0v360" fill="none" style="stroke:var(--ink)" stroke-width="2"/>
<path d="M20 660V300a280 280 0 0 1 560 0v360" fill="none" style="stroke:var(--ink)" stroke-opacity=".25" stroke-width="1"/>
</svg>`;
}

function categoryTiles(base: string): string {
  const preferred: Record<string, string> = { cups: 'tenmoku', bowls: 'celadon', plates: 'chalk', vases: 'oxblood', bottles: 'ash', teaware: 'cobalt' };
  return categories
    .map((c, i) => {
      const count = products.filter((p) => p.category === c.id).length;
      const art = productArt({
        product: { slug: `cat-${c.id}`, shape: c.shape, clay: 'speckled', name: c.name, dimensions: '' },
        glaze: g(preferred[c.id] ?? 'chalk'),
        label: '',
      });
      return `<li class="cat-tile" style="--i:${i}">
  <a href="${base}shop/?cat=${c.id}">
    <span class="cat-tile__art">${art}</span>
    <span class="cat-tile__text"><span class="cat-tile__name">${c.name}</span><span class="cat-tile__blurb">${c.blurb}</span></span>
    <span class="cat-tile__count mono">${count} pieces</span>
  </a>
</li>`;
    })
    .join('\n');
}

function glazeLibrary(base: string): string {
  return glazes
    .map(
      (gl) => `<li>
  <a class="glaze-card" href="${base}shop/?glaze=${gl.id}" style="--rim:${gl.rim};--body:${gl.body};--pool:${gl.pool}">
    <span class="tile tile--lg" aria-hidden="true"></span>
    <span class="glaze-card__name">${gl.name}</span>
    <span class="glaze-card__note">${gl.note}</span>
    <span class="glaze-card__count mono">${products.filter((p) => p.glazes.includes(gl.id)).length} forms · ${gl.finish}</span>
  </a>
</li>`,
    )
    .join('\n');
}

function crackedPot(): string {
  const piece = vesselGroup({ shape: 'moon-vase', glaze: g('oxblood'), clay: 'buff', seed: seedOf('404') }, 'nf');
  return `<svg class="nf__art" viewBox="0 0 520 520" role="img" aria-label="A red moon vase cracked into three shards">
<defs>
  <clipPath id="nf-a"><path d="M0 0H250L205 150 260 260 190 520H0Z"/></clipPath>
  <clipPath id="nf-b"><path d="M250 0H520V300L330 330 260 260 205 150Z"/></clipPath>
  <clipPath id="nf-c"><path d="M260 260 330 330 520 300V520H190Z"/></clipPath>
</defs>
<g transform="translate(60 10)">
  <g clip-path="url(#nf-a)" transform="translate(-18 6) rotate(-4 200 300)">${piece}</g>
  <g clip-path="url(#nf-b)" transform="translate(22 -10) rotate(5 260 200)">${piece.replaceAll('nf-', 'nf2-')}</g>
  <g clip-path="url(#nf-c)" transform="translate(10 18) rotate(2 300 400)">${piece.replaceAll('nf-', 'nf3-')}</g>
</g>
</svg>`;
}

export function renderStatic(name: string, base: string): string {
  switch (name) {
    case 'hero-art':
      return heroArt();
    case 'category-tiles':
      return categoryTiles(base);
    case 'glaze-library':
      return glazeLibrary(base);
    case 'cracked-pot':
      return crackedPot();
    default:
      throw new Error(`Unknown static render: ${name}`);
  }
}
