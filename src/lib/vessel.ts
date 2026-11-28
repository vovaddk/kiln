/**
 * Procedural pottery illustrations.
 *
 * Every product image on the site is drawn here from a half-profile (a list of
 * points from rim to foot), mirrored into a silhouette, then dipped in glaze:
 * the glaze stops above the foot with a wavy, dripping edge and raw clay shows
 * below. No photos, no external assets, crisp at any zoom level.
 */
import type { Glaze, Product, ShapeId } from '../data/catalog.ts';

type Pt = [number, number];

interface ShapeDef {
  /** Right half-profile, top (rim) to bottom (foot), x relative to centre. */
  profile: Pt[];
  /** Show the open mouth as an ellipse with the glazed interior. */
  open?: boolean;
  /** Fraction of the height (from the foot) left unglazed. */
  bare?: number;
  extras?: (ctx: ExtraCtx) => { back: string; front: string };
  flat?: 'plate' | 'platter';
}

interface ExtraCtx {
  id: string;
  glaze: Glaze;
  rim: Pt;
}

const CX = 200;
const FOOT_Y = 440;

const handle = (attachTop: number, attachBottom: number, x: number, reach: number) => ({ id, glaze }: ExtraCtx) => ({
  back: `<path d="M${CX + x - 4} ${attachTop} C ${CX + x + reach} ${attachTop - 6}, ${CX + x + reach + 8} ${attachBottom - 10}, ${CX + x - 4} ${attachBottom}" fill="none" stroke="url(#${id}-handle)" stroke-width="17" stroke-linecap="round"/>
<path d="M${CX + x - 4} ${attachTop} C ${CX + x + reach} ${attachTop - 6}, ${CX + x + reach + 8} ${attachBottom - 10}, ${CX + x - 4} ${attachBottom}" fill="none" stroke="${glaze.pool}" stroke-opacity=".35" stroke-width="5" stroke-linecap="round" transform="translate(4 2)"/>`,
  front: '',
});

const SHAPES: Record<ShapeId, ShapeDef> = {
  mug: {
    profile: [[78, 196], [80, 240], [82, 310], [80, 380], [72, 424], [62, 440]],
    open: true, bare: 0.1,
    extras: handle(236, 372, 80, 70),
  },
  espresso: {
    profile: [[66, 300], [67, 330], [66, 390], [56, 428], [44, 440]],
    open: true, bare: 0.12,
    extras: handle(320, 400, 66, 46),
  },
  cup: {
    profile: [[62, 176], [64, 230], [66, 330], [60, 404], [48, 430], [44, 440]],
    open: true, bare: 0.14,
  },
  bowl: {
    profile: [[152, 296], [148, 326], [132, 376], [98, 418], [58, 436], [52, 440]],
    open: true, bare: 0.08,
  },
  'deep-bowl': {
    profile: [[126, 246], [126, 296], [114, 368], [84, 416], [56, 436], [52, 440]],
    open: true, bare: 0.1,
  },
  'shallow-bowl': {
    profile: [[126, 368], [118, 396], [88, 426], [56, 438], [52, 440]],
    open: true, bare: 0.12,
  },
  plate: { profile: [[170, 360], [52, 440]], flat: 'plate' },
  platter: { profile: [[186, 356], [70, 440]], flat: 'platter' },
  'bud-vase': {
    profile: [[16, 178], [14, 206], [20, 252], [56, 330], [66, 386], [56, 426], [46, 440]],
    bare: 0.1,
  },
  'moon-vase': {
    profile: [[32, 84], [28, 112], [38, 146], [112, 218], [142, 296], [128, 366], [82, 418], [54, 440]],
    bare: 0.07,
  },
  amphora: {
    profile: [[40, 58], [34, 86], [44, 120], [108, 176], [120, 240], [104, 320], [74, 392], [50, 440]],
    bare: 0.08,
    extras: ({ glaze }) => ({
      back: '',
      front: `<ellipse cx="${CX - 104}" cy="172" rx="12" ry="9" fill="${glaze.rim}" opacity=".9"/><ellipse cx="${CX + 104}" cy="172" rx="12" ry="9" fill="${glaze.rim}" opacity=".9"/>
<ellipse cx="${CX - 104}" cy="172" rx="5" ry="4" fill="${glaze.pool}"/><ellipse cx="${CX + 104}" cy="172" rx="5" ry="4" fill="${glaze.pool}"/>`,
    }),
  },
  ikebana: {
    profile: [[150, 346], [158, 368], [152, 404], [124, 432], [112, 440]],
    open: true, bare: 0.14,
  },
  bottle: {
    profile: [[20, 118], [26, 128], [17, 160], [20, 202], [70, 290], [92, 360], [82, 414], [60, 440]],
    bare: 0.09,
  },
  cruet: {
    profile: [[14, 96], [16, 140], [24, 196], [60, 276], [72, 350], [66, 418], [54, 440]],
    bare: 0.09,
    extras: ({ glaze }) => ({
      back: `<path d="M${CX + 10} 104 L ${CX + 40} 84 L ${CX + 18} 118 Z" fill="${glaze.body}"/>`,
      front: '',
    }),
  },
  jar: {
    profile: [[86, 262], [108, 300], [114, 360], [98, 420], [72, 440]],
    bare: 0.1,
    extras: ({ id, glaze }) => ({
      back: '',
      front: `<path d="M${CX - 92} 262 C ${CX - 88} 214, ${CX + 88} 214, ${CX + 92} 262 Z" fill="url(#${id}-glaze)"/>
<path d="M${CX - 92} 262 C ${CX - 88} 214, ${CX + 88} 214, ${CX + 92} 262 Z" fill="url(#${id}-shade)"/>
<ellipse cx="${CX}" cy="222" rx="20" ry="9" fill="${glaze.rim}"/><ellipse cx="${CX}" cy="216" rx="14" ry="7" fill="${glaze.body}"/>
<path d="M${CX - 92} 262 Q ${CX} 274 ${CX + 92} 262" fill="none" stroke="${glaze.pool}" stroke-opacity=".5" stroke-width="2"/>`,
    }),
  },
  teapot: {
    profile: [[66, 252], [116, 290], [136, 350], [118, 410], [74, 440]],
    bare: 0.08,
    extras: ({ id, glaze }) => ({
      back: `<path d="M${CX - 112} 320 C ${CX - 150} 316, ${CX - 168} 284, ${CX - 182} 246 L ${CX - 170} 242 C ${CX - 150} 280, ${CX - 132} 300, ${CX - 104} 364 Z" fill="url(#${id}-glaze)"/>
<path d="M${CX - 58} 254 C ${CX - 60} 150, ${CX + 60} 150, ${CX + 58} 254" fill="none" stroke="#5a3b26" stroke-width="9" stroke-linecap="round"/>
<path d="M${CX - 58} 254 C ${CX - 60} 150, ${CX + 60} 150, ${CX + 58} 254" fill="none" stroke="#8a6040" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9"/>`,
      front: `<path d="M${CX - 68} 254 C ${CX - 62} 222, ${CX + 62} 222, ${CX + 68} 254 Z" fill="url(#${id}-glaze)"/>
<ellipse cx="${CX}" cy="226" rx="13" ry="8" fill="${glaze.rim}"/>
<path d="M${CX - 68} 254 Q ${CX} 266 ${CX + 68} 254" fill="none" stroke="${glaze.pool}" stroke-opacity=".55" stroke-width="2"/>`,
    }),
  },
  kyusu: {
    profile: [[60, 262], [104, 296], [118, 350], [102, 408], [66, 440]],
    bare: 0.08,
    extras: ({ id, glaze }) => ({
      back: `<path d="M${CX - 100} 330 C ${CX - 136} 320, ${CX - 150} 296, ${CX - 160} 270 L ${CX - 148} 266 C ${CX - 136} 290, ${CX - 122} 304, ${CX - 94} 370 Z" fill="url(#${id}-glaze)"/>
<path d="M${CX + 92} 316 L ${CX + 176} 268" stroke="url(#${id}-handle)" stroke-width="24" stroke-linecap="round"/>
<path d="M${CX + 92} 316 L ${CX + 176} 268" stroke="${glaze.pool}" stroke-opacity=".3" stroke-width="8" stroke-linecap="round" transform="translate(2 5)"/>`,
      front: `<path d="M${CX - 62} 262 C ${CX - 56} 234, ${CX + 56} 234, ${CX + 62} 262 Z" fill="url(#${id}-glaze)"/>
<ellipse cx="${CX}" cy="238" rx="11" ry="7" fill="${glaze.rim}"/>
<path d="M${CX - 62} 262 Q ${CX} 273 ${CX + 62} 262" fill="none" stroke="${glaze.pool}" stroke-opacity=".55" stroke-width="2"/>`,
    }),
  },
};

const CLAY: Record<Product['clay'], { base: string; dark: string; speck: number }> = {
  buff: { base: '#cdae88', dark: '#9c7c58', speck: 18 },
  speckled: { base: '#c2a17d', dark: '#8d6d4d', speck: 70 },
  dark: { base: '#7b5640', dark: '#4e3425', speck: 30 },
};

/* ---------- helpers ---------- */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

const f = (n: number) => Math.round(n * 10) / 10;

/** Catmull-Rom spline through points, as cubic Bézier segments. */
function smooth(points: Pt[]): string {
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f(c1[0])} ${f(c1[1])}, ${f(c2[0])} ${f(c2[1])}, ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

function outline(profile: Pt[], open: boolean): string {
  const right = profile.map(([x, y]) => [CX + x, y] as Pt);
  const left = [...profile].reverse().map(([x, y]) => [CX - x, y] as Pt);
  const [rx, ry] = profile[0]!;
  const foot = profile.at(-1)![0];
  const rimDip = open ? rx * 0.16 : rx * 0.3;
  return (
    `M ${f(right[0]![0])} ${f(right[0]![1])}` +
    smooth(right) +
    ` A ${f(foot)} ${f(foot * 0.14)} 0 0 1 ${f(CX - foot)} ${FOOT_Y}` +
    smooth(left) +
    ` A ${f(rx)} ${f(rimDip)} 0 0 0 ${f(CX + rx)} ${f(ry)} Z`
  );
}

function glazeEdge(top: number, glazeY: number, rand: () => number): string {
  // A few short runs rather than long fingers: long drips over a narrow foot read as "teeth".
  const drips = Array.from({ length: 2 + Math.floor(rand() * 3) }, () => ({
    x: 80 + rand() * 240,
    depth: 4 + rand() * 9,
    width: 3 + rand() * 5,
  }));
  const phase = rand() * 6;
  let d = `M 0 ${top} L 400 ${top} L 400 ${f(glazeY)}`;
  for (let x = 400; x >= 0; x -= 5) {
    let y = glazeY + Math.sin(x / 26 + phase) * 2.2 + Math.sin(x / 9 + phase * 2) * 0.8;
    for (const drip of drips) y += drip.depth * Math.exp(-((x - drip.x) ** 2) / (2 * drip.width ** 2));
    d += ` L ${x} ${f(y)}`;
  }
  return `${d} Z`;
}

function speckles(rand: () => number, count: number, area: { x: number; y: number; w: number; h: number }, color: string): string {
  // Dots as zero-length round-capped segments in two paths (fine + coarse) instead of
  // dozens of <circle> elements: same look, a fraction of the DOM, style and layout work.
  let fine = '';
  let coarse = '';
  for (let i = 0; i < count; i++) {
    const big = rand() > 0.6;
    const seg = `M${f(area.x + rand() * area.w)} ${f(area.y + rand() * area.h)}h0`;
    if (big) coarse += seg;
    else fine += seg;
  }
  return `<path d="${fine}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" opacity=".55"/><path d="${coarse}" stroke="${color}" stroke-width="3.6" stroke-linecap="round" opacity=".55"/>`;
}

let uidCounter = 0;
const uid = () => `v${(++uidCounter).toString(36)}`;

/* ---------- drawing ---------- */

function defs(id: string, glaze: Glaze): string {
  const gloss = glaze.finish === 'gloss' ? 0.55 : glaze.finish === 'satin' ? 0.32 : 0.14;
  return `<linearGradient id="${id}-glaze" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${glaze.rim}"/><stop offset=".22" stop-color="${glaze.body}"/>
  <stop offset=".72" stop-color="${glaze.body}"/><stop offset="1" stop-color="${glaze.pool}"/></linearGradient>
<linearGradient id="${id}-handle" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glaze.rim}"/><stop offset=".5" stop-color="${glaze.body}"/><stop offset="1" stop-color="${glaze.pool}"/></linearGradient>
<linearGradient id="${id}-shade" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".18" stop-color="#000" stop-opacity=".08"/>
  <stop offset=".3" stop-color="#fff" stop-opacity="${gloss * 0.35}"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".75" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
<radialGradient id="${id}-spec" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${gloss}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-inside" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="${glaze.pool}"/><stop offset=".7" stop-color="${glaze.body}"/><stop offset="1" stop-color="${glaze.rim}"/></radialGradient>
<radialGradient id="${id}-shadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2a1a10" stop-opacity=".38"/><stop offset="1" stop-color="#2a1a10" stop-opacity="0"/></radialGradient>`;
}

function drawFlat(id: string, glaze: Glaze, clay: (typeof CLAY)[keyof typeof CLAY], kind: 'plate' | 'platter', rand: () => number): string {
  const rx = kind === 'plate' ? 168 : 186;
  const ry = kind === 'plate' ? 56 : 70;
  const cy = 360;
  const well = kind === 'plate' ? 0.68 : 0.74;
  return `<ellipse cx="${CX}" cy="${cy + 34}" rx="${rx * 0.95}" ry="${ry * 0.55}" fill="url(#${id}-shadow)"/>
<ellipse cx="${CX}" cy="${cy + 20}" rx="${rx * 0.55}" ry="${ry * 0.45}" fill="${clay.dark}"/>
<ellipse cx="${CX}" cy="${cy + 11}" rx="${rx}" ry="${ry}" fill="${glaze.pool}"/>
<ellipse cx="${CX}" cy="${cy + 11}" rx="${rx}" ry="${ry}" fill="url(#${id}-shade)" opacity=".6"/>
<ellipse cx="${CX}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${glaze.rim}"/>
<ellipse cx="${CX}" cy="${cy + 2}" rx="${rx * 0.93}" ry="${ry * 0.9}" fill="url(#${id}-glaze)"/>
<ellipse cx="${CX}" cy="${cy + 6}" rx="${rx * well}" ry="${ry * well}" fill="url(#${id}-inside)"/>
<ellipse cx="${CX - rx * 0.35}" cy="${cy - ry * 0.35}" rx="${rx * 0.28}" ry="${ry * 0.16}" fill="url(#${id}-spec)" transform="rotate(-8 ${CX - rx * 0.35} ${cy - ry * 0.35})"/>
${speckles(rand, 26, { x: CX - rx * 0.6, y: cy - ry * 0.5, w: rx * 1.2, h: ry }, glaze.pool)}`;
}

export interface VesselOptions {
  shape: ShapeId;
  glaze: Glaze;
  clay: Product['clay'];
  seed: number;
}

/** The vessel itself (defs + groups) in a 400×500 coordinate space. */
export function vesselGroup({ shape, glaze, clay: clayId, seed }: VesselOptions, id = uid()): string {
  const def = SHAPES[shape];
  const clay = CLAY[clayId];
  const rand = mulberry32(seed);

  if (def.flat) return `<defs>${defs(id, glaze)}</defs>${drawFlat(id, glaze, clay, def.flat, rand)}`;

  const profile = def.profile;
  const top = Math.min(...profile.map((p) => p[1]));
  const height = FOOT_Y - top;
  const glazeY = FOOT_Y - Math.max(26, height * (def.bare ?? 0.1) * 1.4);
  const maxW = Math.max(...profile.map((p) => p[0]));
  const path = outline(profile, !!def.open);
  const [rimX, rimY] = profile[0]!;
  const extras = def.extras?.({ id, glaze, rim: profile[0]! }) ?? { back: '', front: '' };
  const specX = CX - maxW * 0.42;
  const specY = top + height * 0.42;

  return `<defs>${defs(id, glaze)}
<clipPath id="${id}-body"><path d="${path}"/></clipPath>
<clipPath id="${id}-dip"><path d="${glazeEdge(top - 20, glazeY, rand)}"/></clipPath></defs>
<ellipse cx="${CX}" cy="${FOOT_Y + 4}" rx="${maxW * 1.25}" ry="${Math.max(14, maxW * 0.16)}" fill="url(#${id}-shadow)"/>
${extras.back}
<g clip-path="url(#${id}-body)">
  <rect x="0" y="0" width="400" height="500" fill="${clay.base}"/>
  ${speckles(rand, clay.speck, { x: CX - maxW, y: top, w: maxW * 2, h: height }, clay.dark)}
  <g clip-path="url(#${id}-dip)">
    <rect x="0" y="${top - 20}" width="400" height="${height + 40}" fill="url(#${id}-glaze)"/>
    ${glaze.id === 'ash' || glaze.id === 'saffron' || glaze.id === 'shino' ? speckles(rand, 40, { x: CX - maxW, y: top, w: maxW * 2, h: height * 0.9 }, glaze.pool) : ''}
  </g>
  <rect x="${CX - maxW}" y="${top - 30}" width="${maxW * 2}" height="${height + 60}" fill="url(#${id}-shade)"/>
  <ellipse cx="${f(specX)}" cy="${f(specY)}" rx="${f(maxW * 0.12)}" ry="${f(height * 0.3)}" fill="url(#${id}-spec)"/>
</g>
${
  def.open
    ? `<ellipse cx="${CX}" cy="${rimY}" rx="${rimX}" ry="${f(rimX * 0.16)}" fill="url(#${id}-inside)" stroke="${glaze.rim}" stroke-width="3"/>`
    : `<ellipse cx="${CX}" cy="${rimY}" rx="${rimX}" ry="${f(rimX * 0.3)}" fill="${glaze.rim}"/><ellipse cx="${CX}" cy="${rimY + 1}" rx="${f(rimX * 0.62)}" ry="${f(rimX * 0.18)}" fill="#1a110b"/>`
}
${extras.front}`;
}

export type View = 'front' | 'plinth' | 'top' | 'detail' | 'scale';

export const VIEW_LABELS: Record<View, string> = {
  front: 'front view',
  plinth: 'on the studio plinth',
  top: 'from above',
  detail: 'glaze close-up',
  scale: 'with a 10 cm scale',
};

function topView(id: string, glaze: Glaze, shape: ShapeId, seed: number): string {
  const def = SHAPES[shape];
  const rand = mulberry32(seed + 7);
  const maxW = Math.max(...def.profile.map((p) => p[0]));
  const rimW = def.profile[0]![0];
  const R = 170;
  const rim = (rimW / maxW) * R;
  return `<defs><radialGradient id="${id}-t" cx=".42" cy=".4" r=".62"><stop offset="0" stop-color="${glaze.rim}"/><stop offset=".55" stop-color="${glaze.body}"/><stop offset="1" stop-color="${glaze.pool}"/></radialGradient>
<radialGradient id="${id}-ti" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${glaze.pool}"/><stop offset=".8" stop-color="${glaze.body}"/><stop offset="1" stop-color="${glaze.rim}"/></radialGradient></defs>
<circle cx="200" cy="250" r="${R + 6}" fill="#000" opacity=".12"/>
<circle cx="200" cy="246" r="${R}" fill="url(#${id}-t)"/>
${speckles(rand, 60, { x: 60, y: 110, w: 280, h: 280 }, glaze.pool)}
<circle cx="200" cy="246" r="${f(rim)}" fill="${glaze.rim}"/>
<circle cx="200" cy="246" r="${f(rim * (def.open || def.flat ? 0.9 : 0.6))}" fill="${def.open || def.flat ? `url(#${id}-ti)` : '#1a110b'}"/>
<ellipse cx="150" cy="190" rx="44" ry="18" fill="#fff" opacity="${glaze.finish === 'gloss' ? 0.3 : 0.12}" transform="rotate(-35 150 190)"/>`;
}

export interface ArtOptions {
  product: Pick<Product, 'slug' | 'shape' | 'clay' | 'name' | 'dimensions'>;
  glaze: Glaze;
  view?: View;
  /** Accessible name; pass '' for decorative usage. */
  label?: string;
  className?: string;
}

/** A complete <svg> for a product in a given glaze and view. */
export function productArt({ product, glaze, view = 'front', label, className = '' }: ArtOptions): string {
  const id = uid();
  const seed = seedOf(product.slug + glaze.id);
  const opts: VesselOptions = { shape: product.shape, glaze, clay: product.clay, seed };
  const a11y =
    label === ''
      ? 'aria-hidden="true" focusable="false"'
      : `role="img" aria-label="${escape(label ?? `${glaze.name} ${product.name}, ${VIEW_LABELS[view]}`)}"`;
  const cls = className ? ` class="${className}"` : '';
  const bg = `<rect width="400" height="500" style="fill:var(--bg-art)"/>`;

  switch (view) {
    case 'top':
      return `<svg viewBox="0 0 400 500"${cls} ${a11y}>${bg}${topView(id, glaze, product.shape, seed)}</svg>`;
    case 'detail': {
      const def = SHAPES[product.shape];
      const maxW = Math.max(...def.profile.map((p) => p[0]));
      const top = Math.min(...def.profile.map((p) => p[1]));
      const glazeY = def.flat ? 360 : FOOT_Y - Math.max(26, (FOOT_Y - top) * (def.bare ?? 0.1) * 1.4);
      const w = Math.max(110, maxW * 0.9);
      const h = w * 1.25;
      const x = CX - w * 0.55;
      const y = Math.min(glazeY - h * 0.62, 500 - h);
      return `<svg viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}"${cls} ${a11y}><rect x="0" y="0" width="400" height="500" style="fill:var(--bg-art)"/>${vesselGroup(opts, id)}</svg>`;
    }
    case 'plinth':
      return `<svg viewBox="0 0 400 500"${cls} ${a11y}><rect width="400" height="500" style="fill:var(--bg-sunken)"/>
<path d="M0 0H400V330H0Z" style="fill:var(--bg-art)" opacity=".6"/>
<rect x="70" y="448" width="260" height="60" rx="4" fill="#8c6a4c"/><rect x="70" y="448" width="260" height="8" fill="#a98463"/>
<g transform="translate(40 30) scale(.8)">${vesselGroup(opts, id)}</g></svg>`;
    case 'scale': {
      const ticks = Array.from({ length: 11 }, (_, i) => `<line x1="40" x2="${i % 5 === 0 ? 58 : 50}" y1="${440 - i * 20}" y2="${440 - i * 20}"/>`).join('');
      return `<svg viewBox="0 0 400 500"${cls} ${a11y}>${bg}
<g stroke="currentColor" stroke-width="1.5" style="color:var(--ink-muted)"><line x1="40" x2="40" y1="240" y2="440"/>${ticks}</g>
${label === '' ? '' : `<text x="64" y="246" font-family="Martian Mono, monospace" font-size="11" style="fill:var(--ink-muted)">10 cm</text>
<text x="200" y="486" text-anchor="middle" font-family="Martian Mono, monospace" font-size="11" style="fill:var(--ink-muted)">${escape(product.dimensions.split('·')[0]!.trim())}</text>`}
<g transform="translate(70 40) scale(.82)">${vesselGroup(opts, id)}</g></svg>`;
    }
    default:
      return `<svg viewBox="0 0 400 500"${cls} ${a11y}>${bg}
<ellipse cx="200" cy="330" rx="210" ry="190" style="fill:var(--glow-mid)" opacity=".55"/>${vesselGroup(opts, id)}</svg>`;
  }
}

function escape(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

export const GALLERY_VIEWS: View[] = ['front', 'plinth', 'top', 'detail', 'scale'];
