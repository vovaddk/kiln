/**
 * Static catalogue for the fictional Kiln studio.
 * Pure data + pure helpers only: this module is also imported by vite.config.ts
 * at build time to pre-render one HTML file per product, so it must not touch the DOM.
 */

export type CategoryId = 'cups' | 'bowls' | 'plates' | 'vases' | 'bottles' | 'teaware';
export type GlazeId =
  | 'tenmoku'
  | 'celadon'
  | 'shino'
  | 'oxblood'
  | 'ash'
  | 'cobalt'
  | 'chalk'
  | 'saffron';
export type ShapeId =
  | 'mug'
  | 'cup'
  | 'espresso'
  | 'bowl'
  | 'deep-bowl'
  | 'shallow-bowl'
  | 'plate'
  | 'platter'
  | 'bud-vase'
  | 'moon-vase'
  | 'amphora'
  | 'ikebana'
  | 'bottle'
  | 'cruet'
  | 'jar'
  | 'teapot'
  | 'kyusu';

export interface Category {
  id: CategoryId;
  name: string;
  blurb: string;
  shape: ShapeId;
}

export interface Glaze {
  id: GlazeId;
  name: string;
  /** Short tasting-note style description used on swatches. */
  note: string;
  /** Colour at the rim, where the glaze breaks thin. */
  rim: string;
  /** Main body colour. */
  body: string;
  /** Colour where glaze pools thick near the foot. */
  pool: string;
  /** Matte glazes get a softer highlight. */
  finish: 'gloss' | 'satin' | 'matte';
  /** Readable label colour for text placed on the swatch. */
  ink: string;
}

export interface Size {
  id: string;
  label: string;
  detail: string;
  priceDelta: number;
}

export interface Product {
  slug: string;
  name: string;
  category: CategoryId;
  shape: ShapeId;
  price: number;
  glazes: GlazeId[];
  sizes: Size[];
  summary: string;
  story: string;
  dimensions: string;
  care: string;
  firing: { cone: string; atmosphere: string; batch: number };
  /** Higher = earlier in "Featured" sort. */
  featured: number;
  /** ISO date the piece came out of the kiln; used by "Newest" sort. */
  firedOn: string;
  clay: 'buff' | 'speckled' | 'dark';
}

export const FREE_SHIPPING_THRESHOLD = 120;
export const CURRENT_FIRING = 47;

export const categories: Category[] = [
  { id: 'cups', name: 'Mugs & cups', blurb: 'Handles pulled, never cast.', shape: 'mug' },
  { id: 'bowls', name: 'Bowls', blurb: 'For noodles, matcha and cereal at midnight.', shape: 'bowl' },
  { id: 'plates', name: 'Plates', blurb: 'Rolled slabs, trimmed foot rings.', shape: 'plate' },
  { id: 'vases', name: 'Vases', blurb: 'One stem or an armful.', shape: 'moon-vase' },
  { id: 'bottles', name: 'Bottles & jars', blurb: 'Pantry pieces that pour clean.', shape: 'bottle' },
  { id: 'teaware', name: 'Teaware', blurb: 'Pots that drip only when you want them to.', shape: 'teapot' },
];

export const glazes: Glaze[] = [
  { id: 'tenmoku', name: 'Tenmoku', note: 'Iron black, rust where it breaks', rim: '#9a4b24', body: '#3a2016', pool: '#1c120d', finish: 'gloss', ink: '#f6e9dc' },
  { id: 'celadon', name: 'Celadon', note: 'Pale jade over a crackle', rim: '#c9dccd', body: '#9fbca9', pool: '#6f937f', finish: 'gloss', ink: '#1d2b23' },
  { id: 'shino', name: 'Shino', note: 'Fat white with carbon-trapped orange', rim: '#d58a55', body: '#ead3b8', pool: '#c98d62', finish: 'satin', ink: '#3b2414' },
  { id: 'oxblood', name: 'Oxblood', note: 'Copper red, reduction fired', rim: '#d26b4e', body: '#932518', pool: '#5c120c', finish: 'gloss', ink: '#fde8e2' },
  { id: 'ash', name: 'Wood ash', note: 'Runny green-grey with flecks', rim: '#b9bea4', body: '#8b917a', pool: '#5c624d', finish: 'satin', ink: '#1f2219' },
  { id: 'cobalt', name: 'Cobalt', note: 'Deep blue that pools almost black', rim: '#5b7fbf', body: '#24427a', pool: '#121f3d', finish: 'gloss', ink: '#e8eefb' },
  { id: 'chalk', name: 'Chalk', note: 'Dry white, soft to the hand', rim: '#f7f4ee', body: '#e7e1d6', pool: '#cfc6b6', finish: 'matte', ink: '#2c2620' },
  { id: 'saffron', name: 'Iron saffron', note: 'Ochre yellow, iron speckled', rim: '#eec26a', body: '#d19a35', pool: '#9c661b', finish: 'satin', ink: '#2d1d05' },
];

const S = (id: string, label: string, detail: string, priceDelta = 0): Size => ({ id, label, detail, priceDelta });
const ONE = [S('one', 'One size', 'As shown')];

export const products: Product[] = [
  {
    slug: 'morning-mug', name: 'Morning Mug', category: 'cups', shape: 'mug', price: 34,
    glazes: ['tenmoku', 'celadon', 'shino', 'chalk'],
    sizes: [S('s', 'Small', '250 ml'), S('l', 'Large', '400 ml', 6)],
    summary: 'A thick-walled mug that keeps coffee hot through the first email.',
    story: 'Thrown in pairs every Monday. The handle is pulled from the same clay as the body and attached while both are leather-hard, so it never feels like an afterthought. Three fingers fit, the thumb rests on a small ridge.',
    dimensions: 'Small: 8 cm × 9 cm · Large: 9 cm × 11 cm', care: 'Dishwasher and microwave safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 100, firedOn: '2026-11-21', clay: 'speckled',
  },
  {
    slug: 'hearth-mug', name: 'Hearth Mug', category: 'cups', shape: 'mug', price: 38,
    glazes: ['oxblood', 'ash', 'cobalt'], sizes: ONE,
    summary: 'Wide-bellied, low and steady. Made for tea that takes a while.',
    story: 'A squatter cousin of the Morning Mug with a belly that warms both hands. The foot is left raw so you can feel the clay body underneath the glaze.',
    dimensions: '10 cm × 9 cm · 350 ml', care: 'Dishwasher and microwave safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 80, firedOn: '2026-11-21', clay: 'buff',
  },
  {
    slug: 'yunomi-tea-cup', name: 'Yunomi Tea Cup', category: 'cups', shape: 'cup', price: 26,
    glazes: ['celadon', 'ash', 'tenmoku'], sizes: ONE,
    summary: 'A tall handleless cup, trimmed with a deep foot so it never gets too hot to hold.',
    story: 'Yunomi are everyday cups in Japan, and we treat them that way: quick, confident throwing and a single dip of glaze. Each one has a slightly different throwing ring.',
    dimensions: '7 cm × 10 cm · 220 ml', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 46 }, featured: 60, firedOn: '2026-10-30', clay: 'speckled',
  },
  {
    slug: 'espresso-pair', name: 'Espresso Pair', category: 'cups', shape: 'espresso', price: 30,
    glazes: ['chalk', 'tenmoku', 'saffron'], sizes: [S('pair', 'Pair', 'Two cups')],
    summary: 'Two small cups that hold a double shot and nothing more.',
    story: 'Sold as a pair because nobody should drink their first espresso alone. The walls are thicker at the base so the crema stays put.',
    dimensions: '6 cm × 6 cm · 90 ml each', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 55, firedOn: '2026-11-21', clay: 'buff',
  },
  {
    slug: 'field-tumbler', name: 'Field Tumbler', category: 'cups', shape: 'cup', price: 28,
    glazes: ['ash', 'shino'], sizes: ONE,
    summary: 'A water cup for the bedside, the desk and the garden table.',
    story: 'Thrown fast and left with visible finger lines. Wood ash pools in each ring and turns them green.',
    dimensions: '8 cm × 10 cm · 300 ml', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 45 }, featured: 30, firedOn: '2026-10-02', clay: 'speckled',
  },
  {
    slug: 'everyday-bowl', name: 'Everyday Bowl', category: 'bowls', shape: 'bowl', price: 32,
    glazes: ['chalk', 'celadon', 'cobalt'],
    sizes: [S('s', 'Small', '14 cm'), S('m', 'Medium', '17 cm', 8), S('l', 'Large', '21 cm', 18)],
    summary: 'The bowl you reach for without thinking. Three sizes, one shape.',
    story: 'A gentle curve from foot to rim means a spoon always finds the last bite. We make more of these than anything else and still enjoy every one.',
    dimensions: 'Small 14 × 6 cm · Medium 17 × 7 cm · Large 21 × 8 cm', care: 'Dishwasher and microwave safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 95, firedOn: '2026-11-21', clay: 'buff',
  },
  {
    slug: 'noodle-bowl', name: 'Noodle Bowl', category: 'bowls', shape: 'deep-bowl', price: 46,
    glazes: ['tenmoku', 'oxblood'], sizes: ONE,
    summary: 'Deep enough for broth, wide enough for chopsticks to cross.',
    story: 'Tall walls and a generous foot. The inside is glazed in a single pour so the broth line never stains.',
    dimensions: '19 cm × 10 cm · 1.1 l', care: 'Dishwasher and microwave safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 46 }, featured: 70, firedOn: '2026-10-30', clay: 'dark',
  },
  {
    slug: 'nesting-bowls', name: 'Nesting Bowls, set of 3', category: 'bowls', shape: 'bowl', price: 88,
    glazes: ['shino', 'ash'], sizes: [S('set', 'Set of 3', '10, 13 and 16 cm')],
    summary: 'Three bowls that stack inside each other, for prep and for serving.',
    story: 'Thrown off the hump from one block of clay so they share a body and a glaze bath. They live happily in a cupboard as one.',
    dimensions: '10, 13 and 16 cm wide', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 45 }, featured: 50, firedOn: '2026-10-02', clay: 'speckled',
  },
  {
    slug: 'matcha-chawan', name: 'Matcha Chawan', category: 'bowls', shape: 'deep-bowl', price: 64,
    glazes: ['tenmoku', 'ash', 'celadon'], sizes: ONE,
    summary: 'A whisking bowl with a slightly dented wall for the thumb.',
    story: 'Each chawan is altered by hand after throwing, so no two are the same. The inside is smooth enough for a bamboo whisk to move freely.',
    dimensions: '12 cm × 8 cm', care: 'Hand wash recommended.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 47 }, featured: 85, firedOn: '2026-11-21', clay: 'dark',
  },
  {
    slug: 'little-dip-dish', name: 'Little Dip Dish', category: 'bowls', shape: 'shallow-bowl', price: 14,
    glazes: ['saffron', 'cobalt', 'celadon', 'oxblood'], sizes: ONE,
    summary: 'Soy sauce, olive oil, rings, keys. The smallest thing we make.',
    story: 'Pinched rather than thrown, then glazed in whatever colour is left in the bucket at the end of the day.',
    dimensions: '9 cm × 2.5 cm', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 40, firedOn: '2026-11-21', clay: 'buff',
  },
  {
    slug: 'supper-plate', name: 'Supper Plate', category: 'plates', shape: 'plate', price: 36,
    glazes: ['chalk', 'ash', 'tenmoku'],
    sizes: [S('21', 'Side', '21 cm'), S('27', 'Dinner', '27 cm', 8)],
    summary: 'A flat, low-rimmed plate that keeps food where you put it.',
    story: 'Rolled from a slab, then thrown and trimmed on the wheel so the foot ring is true. The rim lifts just enough to catch a sauce.',
    dimensions: '21 cm or 27 cm wide', care: 'Dishwasher and microwave safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 46 }, featured: 75, firedOn: '2026-10-30', clay: 'buff',
  },
  {
    slug: 'side-plate', name: 'Side Plate', category: 'plates', shape: 'plate', price: 22,
    glazes: ['celadon', 'shino'], sizes: ONE,
    summary: 'Toast, cake, a small salad. The plate that is always in the rack.',
    story: 'A lighter, quicker version of the Supper Plate with a slightly deeper well.',
    dimensions: '19 cm wide', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 45 }, featured: 35, firedOn: '2026-10-02', clay: 'speckled',
  },
  {
    slug: 'serving-platter', name: 'Serving Platter', category: 'plates', shape: 'platter', price: 96,
    glazes: ['oxblood', 'chalk'], sizes: ONE,
    summary: 'An oval platter for the whole fish, the whole cake or the whole table.',
    story: 'Slab-built over a plaster hump mould we carved ourselves. Only six survive each firing, which is why it sells out first.',
    dimensions: '42 cm × 28 cm', care: 'Hand wash recommended.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 46 }, featured: 90, firedOn: '2026-10-30', clay: 'buff',
  },
  {
    slug: 'bud-vase', name: 'Bud Vase', category: 'vases', shape: 'bud-vase', price: 24,
    glazes: ['saffron', 'cobalt', 'celadon'], sizes: ONE,
    summary: 'A narrow neck for a single stem from the walk home.',
    story: 'Closed in on the wheel until the neck is barely wider than a pencil. Heavy at the base so it does not tip when the stem leans.',
    dimensions: '6 cm × 12 cm', care: 'Glazed inside and watertight.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 65, firedOn: '2026-11-21', clay: 'buff',
  },
  {
    slug: 'tall-moon-vase', name: 'Tall Moon Vase', category: 'vases', shape: 'moon-vase', price: 120,
    glazes: ['celadon', 'chalk', 'tenmoku'], sizes: ONE,
    summary: 'A full round body on a narrow foot, like a moon resting on a stalk.',
    story: 'Thrown in two halves and joined at the belly. The seam disappears under the glaze but you can feel it with a fingertip.',
    dimensions: '22 cm × 30 cm', care: 'Glazed inside and watertight.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 47 }, featured: 98, firedOn: '2026-11-21', clay: 'speckled',
  },
  {
    slug: 'amphora-vase', name: 'Amphora Vase', category: 'vases', shape: 'amphora', price: 140,
    glazes: ['oxblood', 'ash'], sizes: ONE,
    summary: 'Tall shoulders and two small lugs. Our biggest thrown piece.',
    story: 'Thrown from eight kilos of clay in a single pull. The lugs are pressed on by thumb, and the thumbprints are left in.',
    dimensions: '24 cm × 42 cm', care: 'Glazed inside and watertight.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 45 }, featured: 78, firedOn: '2026-10-02', clay: 'dark',
  },
  {
    slug: 'ikebana-vessel', name: 'Ikebana Vessel', category: 'vases', shape: 'ikebana', price: 78,
    glazes: ['tenmoku', 'shino'], sizes: ONE,
    summary: 'A low, wide vessel for a pin frog and a few branches.',
    story: 'Wide and shallow, with enough weight to hold a kenzan and a heavy branch at an angle.',
    dimensions: '24 cm × 7 cm', care: 'Glazed inside and watertight.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 46 }, featured: 45, firedOn: '2026-10-30', clay: 'dark',
  },
  {
    slug: 'sake-bottle', name: 'Sake Bottle', category: 'bottles', shape: 'bottle', price: 42,
    glazes: ['tenmoku', 'ash'], sizes: ONE,
    summary: 'A tokkuri with a pinched lip that pours without dribbling.',
    story: 'Warm it in a pan of hot water, pour into the Espresso Pair, thank us later.',
    dimensions: '9 cm × 15 cm · 300 ml', care: 'Hand wash recommended.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 47 }, featured: 58, firedOn: '2026-11-21', clay: 'speckled',
  },
  {
    slug: 'oil-cruet', name: 'Oil Cruet', category: 'bottles', shape: 'cruet', price: 48,
    glazes: ['chalk', 'celadon'], sizes: ONE,
    summary: 'A bottle for olive oil with a spout that cuts the drip.',
    story: 'The spout is pulled and then cut with a wire at a steep angle. That cut edge is the only reason it stops cleanly.',
    dimensions: '8 cm × 18 cm · 350 ml', care: 'Hand wash recommended.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 46 }, featured: 52, firedOn: '2026-10-30', clay: 'buff',
  },
  {
    slug: 'lidded-salt-jar', name: 'Lidded Salt Jar', category: 'bottles', shape: 'jar', price: 34,
    glazes: ['shino', 'cobalt'], sizes: ONE,
    summary: 'A small jar with a loose lid, sized for a pinch.',
    story: 'The lid is thrown upside down on the same day as the jar so they shrink together in the kiln.',
    dimensions: '9 cm × 8 cm', care: 'Dishwasher safe.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 45 }, featured: 42, firedOn: '2026-10-02', clay: 'buff',
  },
  {
    slug: 'pantry-jar', name: 'Pantry Jar', category: 'bottles', shape: 'jar', price: 58,
    glazes: ['ash', 'tenmoku'],
    sizes: [S('m', 'Medium', '1 l'), S('l', 'Large', '2 l', 22)],
    summary: 'A lidded storage jar for rice, beans or the good coffee.',
    story: 'The lid sits on a gallery inside the rim so it stays put when the cupboard door slams.',
    dimensions: 'Medium 13 × 15 cm · Large 16 × 19 cm', care: 'Hand wash recommended.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 46 }, featured: 48, firedOn: '2026-10-30', clay: 'speckled',
  },
  {
    slug: 'side-handle-teapot', name: 'Side-handle Teapot', category: 'teaware', shape: 'kyusu', price: 118,
    glazes: ['celadon', 'tenmoku'], sizes: ONE,
    summary: 'A kyusu with a hollow side handle and a built-in clay strainer.',
    story: 'The strainer is a disc of clay pierced with seventy holes, one at a time, before the spout goes on.',
    dimensions: '16 cm × 9 cm · 400 ml', care: 'Hand wash only.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 47 }, featured: 88, firedOn: '2026-11-21', clay: 'dark',
  },
  {
    slug: 'round-teapot', name: 'Round Teapot', category: 'teaware', shape: 'teapot', price: 132,
    glazes: ['chalk', 'oxblood'], sizes: ONE,
    summary: 'A round-bellied pot with a cane handle, for four cups.',
    story: 'Spout, lid and handle are each made separately and fitted by eye. Every one is filled with water and test-poured before it leaves the studio.',
    dimensions: '18 cm × 15 cm · 900 ml', care: 'Hand wash only.',
    firing: { cone: 'Cone 10', atmosphere: 'Gas reduction', batch: 46 }, featured: 82, firedOn: '2026-10-30', clay: 'buff',
  },
  {
    slug: 'tea-set-for-two', name: 'Tea Set for Two', category: 'teaware', shape: 'teapot', price: 156,
    glazes: ['ash', 'shino'], sizes: [S('set', 'Set', 'Pot + 2 cups')],
    summary: 'A small pot and two yunomi, glazed in the same bath.',
    story: 'The pot holds exactly two cups. We fire the set on the same shelf so the ash falls on all three the same way.',
    dimensions: 'Pot 14 × 12 cm · Cups 7 × 8 cm', care: 'Hand wash only.',
    firing: { cone: 'Cone 10', atmosphere: 'Wood and gas', batch: 45 }, featured: 68, firedOn: '2026-10-02', clay: 'speckled',
  },
];

/* ------------------------------------------------------------------ */
/* Stock: deterministic so tests and screenshots are stable.           */
/* ------------------------------------------------------------------ */

/** Products that are sold out in every variant. */
export const SOLD_OUT = new Set(['serving-platter', 'round-teapot']);

/** Explicit variant stock overrides: `${slug}:${glaze}:${size}`. */
const STOCK_OVERRIDES: Record<string, number> = {
  'morning-mug:tenmoku:s': 6,
  'morning-mug:tenmoku:l': 2,
  'morning-mug:celadon:s': 9,
  'morning-mug:celadon:l': 4,
  'morning-mug:shino:s': 1,
  'morning-mug:shino:l': 0,
  'morning-mug:chalk:s': 0,
  'morning-mug:chalk:l': 3,
  'everyday-bowl:cobalt:l': 0,
  'tall-moon-vase:celadon:one': 1,
};

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function variantKey(slug: string, glaze: GlazeId, size: string): string {
  return `${slug}:${glaze}:${size}`;
}

export function stockFor(slug: string, glaze: GlazeId, size: string): number {
  if (SOLD_OUT.has(slug)) return 0;
  const key = variantKey(slug, glaze, size);
  const override = STOCK_OVERRIDES[key];
  if (override !== undefined) return override;
  // 0–8 pieces, with roughly one variant in nine out of stock.
  return hash(key) % 9;
}

export function totalStock(product: Product): number {
  let total = 0;
  for (const g of product.glazes) for (const s of product.sizes) total += stockFor(product.slug, g, s.id);
  return total;
}

export function priceFor(product: Product, sizeId: string): number {
  const size = product.sizes.find((s) => s.id === sizeId);
  return product.price + (size?.priceDelta ?? 0);
}

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getGlaze(id: string): Glaze | undefined {
  return glazes.find((g) => g.id === id);
}

export function getCategory(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

export const PRICE_MIN = 0;
export const PRICE_MAX = Math.ceil(Math.max(...products.map((p) => p.price + Math.max(...p.sizes.map((s) => s.priceDelta)))) / 10) * 10;
