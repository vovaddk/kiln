/**
 * Form validation that keeps native constraint validation (required, type,
 * pattern, min/max…) as the source of truth, adds custom rules through
 * setCustomValidity(), and fixes what native bubbles get wrong:
 *
 * - errors appear only after the user has left a field (or tried to submit),
 *   never while they are still typing the first time;
 * - the error text is linked with aria-describedby only while it is shown, and
 *   aria-invalid starts as "false" so screen readers do not announce "invalid"
 *   on untouched empty fields;
 * - an error that appears on blur is announced once through a single polite
 *   live region, a moment later so it does not talk over the next field;
 * - a failed submit renders an error summary with links to each field and
 *   moves focus to it.
 */
import { announce } from './announce.ts';
import { html } from './dom.ts';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type CustomRule = (el: Field, form: HTMLFormElement) => string | undefined;

export interface EnhanceOptions {
  rules?: Record<string, CustomRule>;
  summary?: HTMLElement | null;
  onSubmit: (data: FormData, form: HTMLFormElement) => void | Promise<void>;
}

const isField = (el: Element | null): el is Field =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

function labelText(el: Field): string {
  return el.dataset.label ?? el.labels?.[0]?.textContent?.replace(/\s*\(optional\)\s*/i, '').trim() ?? el.name;
}

function messageFor(el: Field): string {
  const v = el.validity;
  const label = labelText(el);
  if (v.customError) return el.validationMessage;
  if (v.valueMissing) {
    if (el instanceof HTMLSelectElement) return `Choose a ${label.toLowerCase()}.`;
    if (el.type === 'radio' || el.type === 'checkbox') return el.dataset.requiredMessage ?? `Choose an option for ${label.toLowerCase()}.`;
    return el.dataset.requiredMessage ?? `Enter your ${label.toLowerCase()}.`;
  }
  if (v.typeMismatch && el.type === 'email') return 'Enter an email address like name@example.com.';
  if (v.patternMismatch) return el.dataset.patternMessage ?? `Check the format of your ${label.toLowerCase()}.`;
  if (v.tooShort) return `${label} needs at least ${(el as HTMLInputElement).minLength} characters.`;
  if (v.tooLong) return `${label} can be at most ${(el as HTMLInputElement).maxLength} characters.`;
  if (v.rangeUnderflow || v.rangeOverflow) return `${label} is out of range.`;
  return el.validationMessage || `Check your ${label.toLowerCase()}.`;
}

export function enhanceForm(form: HTMLFormElement, { rules = {}, summary, onSubmit }: EnhanceOptions) {
  form.noValidate = true;
  const touched = new WeakSet<Field>();
  const dirty = new WeakSet<Field>();
  const announced = new WeakSet<Field>();

  // willValidate is false for controls inside a disabled <fieldset> too; el.disabled only
  // reflects the control's own attribute, so it would still validate a hidden address block.
  const fields = (): Field[] => [...form.elements].filter(isField).filter((el) => el.willValidate);

  for (const el of fields()) el.setAttribute('aria-invalid', 'false');

  function errorEl(el: Field): HTMLElement | null {
    const id = el.dataset.error;
    return id ? document.getElementById(id) : null;
  }

  function show(el: Field, message: string | null, speak: boolean) {
    const err = errorEl(el);
    const wrap = el.closest<HTMLElement>('.field, fieldset');
    const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== err?.id);
    // Radio groups share one error: apply state to every radio in the group.
    const group = el.type === 'radio' ? [...form.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(el.name)}"]`)] : [el];
    if (message) {
      if (err) err.textContent = message;
      wrap?.setAttribute('data-invalid', 'true');
      for (const g of group) {
        g.setAttribute('aria-invalid', 'true');
        if (err) g.setAttribute('aria-describedby', [...ids, err.id].join(' '));
      }
      if (speak && !announced.has(el)) {
        announced.add(el);
        announce(`${labelText(el)}: ${message}`, { delay: 500 });
      }
    } else {
      wrap?.removeAttribute('data-invalid');
      for (const g of group) {
        g.setAttribute('aria-invalid', 'false');
        if (ids.length) g.setAttribute('aria-describedby', ids.join(' '));
        else g.removeAttribute('aria-describedby');
      }
      announced.delete(el);
    }
  }

  function check(el: Field): boolean {
    const rule = rules[el.name];
    el.setCustomValidity('');
    // `required` accepts "   "; treat whitespace-only text as missing.
    const isText = !(el instanceof HTMLSelectElement) && el.type !== 'checkbox' && el.type !== 'radio';
    if (isText && el.required && el.value !== '' && el.value.trim() === '') {
      el.setCustomValidity(el.dataset.requiredMessage ?? `Enter your ${labelText(el).toLowerCase()}.`);
    }
    if (rule && el.validity.valid) el.setCustomValidity(rule(el, form) ?? '');
    return el.validity.valid;
  }

  /** Keep a visible error summary in step with the fields: drop fixed or disabled ones. */
  function refreshSummary() {
    if (!summary || summary.hidden) return;
    const invalid = fields().filter((el) => touched.has(el) && !check(el));
    if (invalid.length) renderSummary(invalid);
    else summary.hidden = true;
  }

  function validate(el: Field, speak = false): boolean {
    const ok = check(el);
    show(el, ok ? null : messageFor(el), speak);
    return ok;
  }

  form.addEventListener('input', (e) => {
    const el = e.target as Element;
    if (!isField(el)) return;
    dirty.add(el);
    // Once a field has shown an error, re-check as the user types so the error clears immediately.
    if (touched.has(el)) {
      validate(el);
      refreshSummary();
    }
  });

  form.addEventListener('change', (e) => {
    const el = e.target as Element;
    if (!isField(el)) return;
    if (el instanceof HTMLSelectElement || el.type === 'checkbox' || el.type === 'radio') {
      touched.add(el);
      validate(el, true);
      refreshSummary();
    }
  });

  form.addEventListener('focusout', (e) => {
    const el = e.target as Element;
    if (!isField(el) || !dirty.has(el)) return;
    touched.add(el);
    validate(el, true);
  });

  function renderSummary(invalid: Field[]) {
    if (!summary) return;
    const seen = new Set<string>();
    const unique = invalid.filter((el) => (seen.has(el.name) ? false : (seen.add(el.name), true)));
    summary.hidden = false;
    summary.innerHTML = String(html`
      <h2 tabindex="-1" data-summary-title>${unique.length === 1 ? 'There is 1 thing to fix' : `There are ${unique.length} things to fix`}</h2>
      <ul>
        ${unique.map((el) => html`<li><a href="#${el.id}">${messageFor(el)}</a></li>`)}
      </ul>`);
    summary.querySelectorAll<HTMLAnchorElement>('a').forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(a.hash.slice(1));
        target?.focus();
        target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }),
    );
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const invalid: Field[] = [];
    for (const el of fields()) {
      touched.add(el);
      announced.add(el); // focus will move to the summary; don't double-announce
      if (!validate(el)) invalid.push(el);
    }
    if (invalid.length) {
      if (summary) {
        renderSummary(invalid);
        summary.querySelector<HTMLElement>('[data-summary-title]')?.focus();
      } else {
        invalid[0]!.focus();
      }
      return;
    }
    if (summary) summary.hidden = true;
    await onSubmit(new FormData(form), form);
  });

  return {
    refreshSummary,
    revalidate(name: string) {
      const el = form.elements.namedItem(name);
      if (isField(el as Element) && touched.has(el as Field)) validate(el as Field);
    },
    reset() {
      for (const el of fields()) {
        touched.delete(el);
        dirty.delete(el);
        show(el, null, false);
      }
      if (summary) summary.hidden = true;
    },
  };
}

/* ---------- custom rules used at checkout ---------- */

export function luhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return digits.length >= 12 && sum % 10 === 0;
}

export function expiryProblem(value: string, now = new Date()): string | undefined {
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(value.trim());
  if (!m) return 'Enter the expiry date as MM / YY.';
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return 'The month must be between 01 and 12.';
  const endOfMonth = new Date(year, month, 1);
  if (endOfMonth <= now) return 'This card has expired.';
  if (year > now.getFullYear() + 20) return 'Check the expiry year.';
  return undefined;
}

/** Postal code formats for the countries we ship to. */
export const POSTCODES: Record<string, { pattern: RegExp; example: string }> = {
  UA: { pattern: /^\d{5}$/, example: '79000' },
  PL: { pattern: /^\d{2}-\d{3}$/, example: '00-950' },
  DE: { pattern: /^\d{5}$/, example: '10115' },
  NL: { pattern: /^\d{4}\s?[A-Z]{2}$/i, example: '1012 AB' },
  GB: { pattern: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i, example: 'SW1A 1AA' },
  FR: { pattern: /^\d{5}$/, example: '75001' },
};
