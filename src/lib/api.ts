/**
 * A fake network layer over the static catalogue, so every async UI state
 * (loading skeleton, slow network, offline error, retry) is real and testable.
 *
 * The mode comes from `?network=fast|slow|offline` (remembered for the tab in
 * sessionStorage) or from the "Demo states" panel.
 */
import {
  type GlazeId,
  type Product,
  getProduct,
  products,
  stockFor,
  totalStock,
  variantKey,
} from '../data/catalog.ts';
import { sleep } from './dom.ts';

export type NetworkMode = 'fast' | 'slow' | 'offline';
const MODES: NetworkMode[] = ['fast', 'slow', 'offline'];
const KEY = 'kiln:network';

export class ApiError extends Error {
  override name = 'ApiError';
}

function readMode(): NetworkMode {
  try {
    const fromUrl = new URLSearchParams(location.search).get('network');
    if (fromUrl && (MODES as string[]).includes(fromUrl)) {
      sessionStorage.setItem(KEY, fromUrl);
      return fromUrl as NetworkMode;
    }
    const stored = sessionStorage.getItem(KEY);
    if (stored && (MODES as string[]).includes(stored)) return stored as NetworkMode;
  } catch {
    /* storage blocked: fall through to the default */
  }
  return 'fast';
}

let mode: NetworkMode = readMode();
document.documentElement.dataset.network = mode;

export const getNetworkMode = (): NetworkMode => mode;

export function setNetworkMode(next: NetworkMode): void {
  mode = next;
  document.documentElement.dataset.network = next;
  try {
    sessionStorage.setItem(KEY, next);
  } catch {
    /* non-persistent is fine */
  }
  document.dispatchEvent(new CustomEvent('kiln:network', { detail: next }));
}

async function request<T>(produce: () => T, signal?: AbortSignal, weight = 1): Promise<T> {
  const jitter = Math.random();
  const delay = mode === 'slow' ? 2600 + jitter * 700 : mode === 'offline' ? 650 : (180 + jitter * 140) * weight;
  await sleep(delay, signal);
  if (mode === 'offline') throw new ApiError('The kiln room has no signal. Check your connection and try again.');
  return structuredClone(produce());
}

/** Shown after this long without a response. */
export const SLOW_AFTER_MS = 1500;

/** Calls `onSlow` if the promise has not settled within `SLOW_AFTER_MS`. */
export function watchSlow<T>(promise: Promise<T>, onSlow: () => void): Promise<T> {
  const t = setTimeout(onSlow, SLOW_AFTER_MS);
  return promise.finally(() => clearTimeout(t));
}

export interface ProductSummary extends Product {
  stock: number;
}

export type Inventory = Record<string, number>;

const CURRENT_ORDER_PREFIX = '47-';

export const api = {
  listProducts(signal?: AbortSignal): Promise<ProductSummary[]> {
    return request(() => products.map((p) => ({ ...p, stock: totalStock(p) })), signal);
  },

  getInventory(slug: string, signal?: AbortSignal): Promise<Inventory> {
    return request(() => {
      const p = getProduct(slug);
      if (!p) throw new ApiError('Unknown product');
      const inv: Inventory = {};
      for (const g of p.glazes) for (const s of p.sizes) inv[variantKey(p.slug, g, s.id)] = stockFor(p.slug, g as GlazeId, s.id);
      return inv;
    }, signal, 0.8);
  },

  submitOrder(signal?: AbortSignal): Promise<{ id: string }> {
    return request(() => ({ id: `KLN-${CURRENT_ORDER_PREFIX}${Math.floor(1000 + Math.random() * 9000)}` }), signal, 4);
  },

  subscribe(email: string, signal?: AbortSignal): Promise<{ email: string }> {
    return request(() => ({ email }), signal, 2);
  },
};

