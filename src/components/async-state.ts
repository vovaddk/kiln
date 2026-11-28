import { ApiError } from '../lib/api.ts';
import { html, raw, type SafeHtml } from '../lib/dom.ts';
import { icon } from '../lib/icons.ts';

export function slowNotice(what = 'pieces'): SafeHtml {
  return html`<p class="slow-note"><span class="spinner" aria-hidden="true"></span>Still loading ${what}. The connection is slow, hang on a moment.</p>`;
}

export function errorState(err: unknown, title = 'We couldn’t load this'): SafeHtml {
  const message = err instanceof ApiError ? err.message : 'Something went wrong on our side.';
  return html`<div class="notice notice--danger" role="alert">
    ${raw(icon.cloudOff)}
    <div class="stack" style="--stack: var(--space-2xs)">
      <h3>${title}</h3>
      <p>${message}</p>
      <button class="btn btn--ghost" type="button" data-retry>${raw(icon.refresh)} Try again</button>
    </div>
  </div>`;
}

/** Re-run `load` whenever the network mode is changed from the Demo states panel. */
export function onNetworkChange(load: () => void): void {
  document.addEventListener('kiln:network', () => load());
}
