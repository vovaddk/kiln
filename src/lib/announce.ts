/**
 * One polite live region for the whole page (screen readers), plus an optional
 * visible toast. Creating several live regions, or showing a hidden one, is
 * announced unreliably, so everything goes through here.
 */
let region: HTMLElement | null = null;
let toast: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function ensure() {
  if (!region) {
    region = document.createElement('div');
    region.className = 'visually-hidden';
    region.setAttribute('aria-live', 'polite');
    region.id = 'announcer';
    document.body.append(region);
  }
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('aria-hidden', 'true'); // the live region speaks; the toast is visual only
    document.body.append(toast);
  }
}

export function announce(message: string, { delay = 100, visual = false } = {}): void {
  ensure();
  clearTimeout(timer);
  region!.textContent = '';
  timer = setTimeout(() => {
    region!.textContent = message;
  }, delay);
  if (visual) {
    clearTimeout(toastTimer);
    toast!.textContent = message;
    requestAnimationFrame(() => toast!.classList.add('is-visible'));
    toastTimer = setTimeout(() => toast!.classList.remove('is-visible'), 3200);
  }
}
