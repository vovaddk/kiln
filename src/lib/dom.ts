/** Tiny, safe templating: interpolations are escaped unless wrapped in `raw()`. */
export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export const raw = (value: string): SafeHtml => new SafeHtml(value);

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

type Value = SafeHtml | string | number | boolean | null | undefined | Value[];

function render(value: Value): string {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Value[]): SafeHtml {
  let out = strings[0] ?? '';
  values.forEach((v, i) => {
    out += render(v) + (strings[i + 1] ?? '');
  });
  return new SafeHtml(out);
}

export function $(selector: string, root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(selector);
}

export function $$<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] {
  return [...root.querySelectorAll<T>(selector)];
}

/**
 * Replace a container's markup without losing keyboard focus: the focused control is
 * found again by its `data-fkey` after the re-render. If it no longer exists (a removed
 * line, say), `fallback` decides where focus goes so it is never dropped on <body>.
 */
const lastMarkup = new WeakMap<Element, string>();

export function patch(container: Element, markup: SafeHtml | string, fallback?: () => HTMLElement | null | undefined): void {
  const next = String(markup);
  // Identical markup: leave the DOM alone, so focused elements (and a dialog's saved
  // "return focus here" element) are not replaced by look-alike copies.
  if (lastMarkup.get(container) === next) return;
  lastMarkup.set(container, next);
  const active = document.activeElement;
  const key = active instanceof HTMLElement && container.contains(active) ? active.dataset.fkey : undefined;
  const hadFocus = !!active && container.contains(active);
  container.innerHTML = next;
  if (!hadFocus) return;
  const again = key ? container.querySelector<HTMLElement>(`[data-fkey="${CSS.escape(key)}"]`) : null;
  const target = again && !(again as HTMLButtonElement).disabled ? again : fallback?.();
  target?.focus({ preventScroll: !!again });
}

export const BASE = import.meta.env.BASE_URL;
export const url = (path = ''): string => `${BASE}${path.replace(/^\//, '')}`;
export const productUrl = (slug: string): string => url(`product/${slug}/`);

export const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });
}
