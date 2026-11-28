/**
 * Cart store persisted in localStorage.
 * - Every line is re-validated on load (unknown products, glazes or sizes are
 *   dropped, quantities are clamped to stock), so a stale or hand-edited value
 *   can never break the page.
 * - Other tabs stay in sync through the `storage` event.
 */
import {
  FREE_SHIPPING_THRESHOLD,
  type Glaze,
  type GlazeId,
  type Product,
  type Size,
  getGlaze,
  getProduct,
  priceFor,
  stockFor,
} from '../data/catalog.ts';

export interface CartLine {
  slug: string;
  glaze: GlazeId;
  size: string;
  qty: number;
}

export interface ResolvedLine extends CartLine {
  key: string;
  product: Product;
  glazeInfo: Glaze;
  sizeInfo: Size;
  unitPrice: number;
  total: number;
  stock: number;
}

export type ShippingMethod = 'standard' | 'express' | 'pickup';

export const SHIPPING: Record<ShippingMethod, { label: string; detail: string; price: number; freeOver: boolean }> = {
  standard: { label: 'Standard', detail: '3–5 working days, packed in recycled paper', price: 6.9, freeOver: true },
  express: { label: 'Express', detail: 'Next working day if ordered before 14:00', price: 14.9, freeOver: false },
  pickup: { label: 'Studio pickup', detail: 'Lviv, Thursday to Saturday, 11:00–18:00', price: 0, freeOver: false },
};

const KEY = 'kiln:cart:v1';
export const MAX_QTY = 20;

export const lineKey = (l: Pick<CartLine, 'slug' | 'glaze' | 'size'>): string => `${l.slug}|${l.glaze}|${l.size}`;

const events = new EventTarget();
// Declared after every helper load() uses (lineKey, sanitize's constants): module-level
// `const`s are in the temporal dead zone until their line runs.
let lines: CartLine[] = load();


function sanitize(input: unknown): CartLine[] {
  if (!Array.isArray(input)) return [];
  const out = new Map<string, CartLine>();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const { slug, glaze, size, qty } = raw as Record<string, unknown>;
    if (typeof slug !== 'string' || typeof glaze !== 'string' || typeof size !== 'string') continue;
    const product = getProduct(slug);
    if (!product || !product.glazes.includes(glaze as GlazeId) || !product.sizes.some((s) => s.id === size)) continue;
    const stock = stockFor(slug, glaze as GlazeId, size);
    const n = Math.min(Math.max(1, Math.floor(Number(qty) || 0)), stock, MAX_QTY);
    if (n < 1) continue;
    const line = { slug, glaze: glaze as GlazeId, size, qty: n };
    out.set(lineKey(line), line);
  }
  return [...out.values()];
}

function load(): CartLine[] {
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function commit(next: CartLine[]): void {
  lines = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* quota or privacy mode: the cart still works for this page view */
  }
  events.dispatchEvent(new Event('change'));
}

addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  lines = load();
  events.dispatchEvent(new Event('change'));
});

export const cart = {
  subscribe(fn: () => void): () => void {
    events.addEventListener('change', fn);
    return () => events.removeEventListener('change', fn);
  },

  lines(): ResolvedLine[] {
    return lines.flatMap((l) => {
      const product = getProduct(l.slug);
      const glazeInfo = getGlaze(l.glaze);
      const sizeInfo = product?.sizes.find((s) => s.id === l.size);
      if (!product || !glazeInfo || !sizeInfo) return [];
      const unitPrice = priceFor(product, l.size);
      return [{ ...l, key: lineKey(l), product, glazeInfo, sizeInfo, unitPrice, total: unitPrice * l.qty, stock: stockFor(l.slug, l.glaze, l.size) }];
    });
  },

  count(): number {
    return lines.reduce((n, l) => n + l.qty, 0);
  },

  qtyOf(l: Pick<CartLine, 'slug' | 'glaze' | 'size'>): number {
    return lines.find((x) => lineKey(x) === lineKey(l))?.qty ?? 0;
  },

  /** Adds up to the available stock. Returns how many were actually added. */
  add(l: CartLine): number {
    const key = lineKey(l);
    const stock = Math.min(stockFor(l.slug, l.glaze, l.size), MAX_QTY);
    const existing = lines.find((x) => lineKey(x) === key);
    const current = existing?.qty ?? 0;
    const next = Math.min(current + l.qty, stock);
    const added = next - current;
    if (added <= 0) return 0;
    commit(existing ? lines.map((x) => (lineKey(x) === key ? { ...x, qty: next } : x)) : [...lines, { ...l, qty: next }]);
    return added;
  },

  setQty(key: string, qty: number): void {
    const line = lines.find((x) => lineKey(x) === key);
    if (!line) return;
    const stock = Math.min(stockFor(line.slug, line.glaze, line.size), MAX_QTY);
    const n = Math.min(Math.max(0, Math.floor(qty)), stock);
    commit(n === 0 ? lines.filter((x) => lineKey(x) !== key) : lines.map((x) => (lineKey(x) === key ? { ...x, qty: n } : x)));
  },

  remove(key: string): void {
    commit(lines.filter((x) => lineKey(x) !== key));
  },

  clear(): void {
    commit([]);
  },

  replace(next: CartLine[]): void {
    commit(sanitize(next));
  },
};

export interface Totals {
  subtotal: number;
  shipping: number;
  total: number;
  freeShipping: boolean;
  remainingForFree: number;
  progress: number;
}

export function totals(method: ShippingMethod = 'standard'): Totals {
  const subtotal = cart.lines().reduce((s, l) => s + l.total, 0);
  const option = SHIPPING[method];
  const freeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = subtotal === 0 ? 0 : option.freeOver && freeShipping ? 0 : option.price;
  return {
    subtotal,
    shipping,
    total: subtotal + shipping,
    freeShipping,
    remainingForFree: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal),
    progress: Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)),
  };
}
