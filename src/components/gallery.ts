/**
 * Product gallery: a native scroll-snap track (so touch swipe, trackpad and
 * momentum are the browser's own), with buttons, thumbnails and arrow keys on
 * top; plus a full-screen lightbox with zoom (wheel, pinch, double-tap,
 * buttons, +/− keys) and drag-to-pan.
 */
import type { Glaze, Product } from '../data/catalog.ts';
import { html, prefersReducedMotion, raw } from '../lib/dom.ts';
import { icon } from '../lib/icons.ts';
import { GALLERY_VIEWS, productArt, VIEW_LABELS, type View } from '../lib/vessel.ts';
import { setupDialog } from './boot.ts';

export function galleryMarkup(product: Product, glaze: Glaze) {
  const n = GALLERY_VIEWS.length;
  return html`<div class="gallery" data-gallery>
    <div class="gallery__stage">
      <div class="gallery__viewport" tabindex="0" role="region" aria-roledescription="carousel" aria-label="${product.name} images. Use arrow keys to browse." data-viewport>
        <div class="gallery__track" data-track>
          ${GALLERY_VIEWS.map(
            (view, i) => html`<div class="gallery__slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}: ${VIEW_LABELS[view]}" data-view="${view}" ${i === 0 ? raw('style="view-transition-name: vessel"') : ''}>
              ${raw(productArt({ product, glaze, view }))}
            </div>`,
          )}
        </div>
      </div>
      <button class="gallery__nav gallery__nav--prev icon-btn" type="button" data-prev aria-label="Previous image">${raw(icon.left)}</button>
      <button class="gallery__nav gallery__nav--next icon-btn" type="button" data-next aria-label="Next image">${raw(icon.right)}</button>
      <button class="gallery__zoom btn btn--ghost" type="button" data-zoom aria-haspopup="dialog">${raw(icon.expand)}<span>Zoom</span></button>
      <p class="gallery__counter mono" aria-hidden="true"><span data-index>1</span> / ${n}</p>
    </div>
    <div class="gallery__thumbs" role="group" aria-label="Choose an image">
      ${GALLERY_VIEWS.map(
        (view, i) => html`<button type="button" class="gallery__thumb" data-thumb="${i}" aria-label="Show image ${i + 1}: ${VIEW_LABELS[view]}" ${i === 0 ? raw('aria-current="true"') : ''}>
          ${raw(productArt({ product, glaze, view, label: '' }))}
        </button>`,
      )}
    </div>
  </div>`;
}

export function updateGalleryGlaze(root: HTMLElement, product: Product, glaze: Glaze): void {
  root.querySelectorAll<HTMLElement>('[data-view]').forEach((slide) => {
    slide.innerHTML = productArt({ product, glaze, view: slide.dataset.view as View });
  });
  root.querySelectorAll<HTMLElement>('[data-thumb]').forEach((thumb) => {
    thumb.innerHTML = productArt({ product, glaze, view: GALLERY_VIEWS[Number(thumb.dataset.thumb)]!, label: '' });
  });
}

export function initGallery(root: HTMLElement, product: Product, currentGlaze: () => Glaze): void {
  const productName = product.name;
  const viewport = root.querySelector<HTMLElement>('[data-viewport]')!;
  const slides = [...root.querySelectorAll<HTMLElement>('.gallery__slide')];
  const thumbs = [...root.querySelectorAll<HTMLButtonElement>('[data-thumb]')];
  const prev = root.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
  const indexEl = root.querySelector<HTMLElement>('[data-index]')!;
  let index = 0;

  function setIndex(i: number) {
    index = i;
    indexEl.textContent = String(i + 1);
    thumbs.forEach((t, j) => (j === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
  }

  // While a button/key-driven smooth scroll runs, scroll events report intermediate slides;
  // ignore them until the target is reached so the index never flickers backwards.
  let pending: number | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;

  function go(i: number) {
    const target = Math.max(0, Math.min(slides.length - 1, i));
    if (target === index && Math.round(viewport.scrollLeft / viewport.clientWidth) === target) return;
    pending = target;
    clearTimeout(pendingTimer);
    // Safety net: if the scroll never lands on the target, resync from the real position.
    pendingTimer = setTimeout(() => {
      pending = null;
      const actual = Math.round(viewport.scrollLeft / viewport.clientWidth);
      if (actual !== index) setIndex(actual);
    }, 1200);
    viewport.scrollTo({ left: target * viewport.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setIndex(target);
  }

  let frame = 0;
  viewport.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const i = Math.round(viewport.scrollLeft / viewport.clientWidth);
      if (pending !== null) {
        if (i === pending) pending = null;
        return;
      }
      if (i !== index) setIndex(i);
    });
  });

  prev.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));
  thumbs.forEach((t, i) => t.addEventListener('click', () => go(i)));
  viewport.addEventListener('keydown', (e) => {
    const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: slides.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      go(keys[e.key]!);
    } else if (e.key === 'Enter') {
      openLightbox(index);
    }
  });
  // Keep the current slide in place when the viewport is resized.
  new ResizeObserver(() => viewport.scrollTo({ left: index * viewport.clientWidth })).observe(viewport);

  root.querySelector('[data-zoom]')!.addEventListener('click', () => openLightbox(index));
  viewport.addEventListener('dblclick', () => openLightbox(index));

  setIndex(0);

  /* ---------------- lightbox ---------------- */

  const dialog = document.querySelector<HTMLDialogElement>('#lightbox')!;
  const stage = dialog.querySelector<HTMLElement>('[data-stage]')!;
  const art = dialog.querySelector<HTMLElement>('[data-art]')!;
  const title = dialog.querySelector<HTMLElement>('[data-lightbox-title]')!;
  const readout = dialog.querySelector<HTMLElement>('[data-readout]')!;
  const zoomIn = dialog.querySelector<HTMLButtonElement>('[data-zoom-in]')!;
  const zoomOut = dialog.querySelector<HTMLButtonElement>('[data-zoom-out]')!;
  let lbIndex = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  const MIN = 1;
  const MAX = 4;

  if (!dialog.dataset.wired) {
    dialog.dataset.wired = 'true';
    setupDialog(dialog);
  }

  function apply() {
    // Clamp so the image can never be dragged completely out of view.
    const w = art.offsetWidth;
    const h = art.offsetHeight;
    tx = Math.min(0, Math.max(w - w * scale, tx));
    ty = Math.min(0, Math.max(h - h * scale, ty));
    art.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    stage.dataset.zoomed = String(scale > 1);
    readout.textContent = `${Math.round(scale * 100)}%`;
    zoomIn.disabled = scale >= MAX;
    zoomOut.disabled = scale <= MIN;
  }

  /** Zoom keeping the point (px, py), relative to the art box, fixed under the cursor. */
  function zoomTo(nextScale: number, px = art.offsetWidth / 2, py = art.offsetHeight / 2) {
    const s = Math.max(MIN, Math.min(MAX, nextScale));
    tx = px - ((px - tx) * s) / scale;
    ty = py - ((py - ty) * s) / scale;
    scale = s;
    if (scale === 1) tx = ty = 0;
    apply();
  }

  function show(i: number) {
    lbIndex = (i + slides.length) % slides.length;
    art.innerHTML = productArt({ product, glaze: currentGlaze(), view: GALLERY_VIEWS[lbIndex]! });
    title.textContent = `${productName}, ${lbIndex + 1} of ${slides.length}`;
    scale = 1;
    tx = ty = 0;
    apply();
  }

  function openLightbox(i: number) {
    show(i);
    dialog.showModal();
  }

  /** Pointer position in the art's untransformed box (transform-origin is 0 0). */
  const artPoint = (e: { clientX: number; clientY: number }) => {
    const box = art.getBoundingClientRect();
    return { x: e.clientX - (box.left - tx), y: e.clientY - (box.top - ty) };
  };

  dialog.onclick = (e) => {
    const t = e.target as Element;
    if (t.closest('[data-zoom-in]')) zoomTo(scale * 1.5);
    else if (t.closest('[data-zoom-out]')) zoomTo(scale / 1.5);
    else if (t.closest('[data-lb-prev]')) show(lbIndex - 1);
    else if (t.closest('[data-lb-next]')) show(lbIndex + 1);
  };

  dialog.onkeydown = (e) => {
    if (e.key === '+' || e.key === '=') zoomTo(scale * 1.5);
    else if (e.key === '-' || e.key === '_') zoomTo(scale / 1.5);
    else if (e.key === '0') zoomTo(1);
    else if (scale > 1 && e.key.startsWith('Arrow')) {
      const step = 40;
      if (e.key === 'ArrowLeft') tx += step;
      if (e.key === 'ArrowRight') tx -= step;
      if (e.key === 'ArrowUp') ty += step;
      if (e.key === 'ArrowDown') ty -= step;
      apply();
    } else if (e.key === 'ArrowLeft') show(lbIndex - 1);
    else if (e.key === 'ArrowRight') show(lbIndex + 1);
    else return;
    e.preventDefault();
  };

  stage.onwheel = (e) => {
    e.preventDefault();
    const { x, y } = artPoint(e);
    zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), x, y);
  };

  // Pointer handling: one pointer pans (when zoomed), two pointers pinch.
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchStart = 0;
  let pinchScale = 1;
  let moved = false;
  let lastTap = 0;

  stage.onpointerdown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle click is not a tap
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      pinchScale = scale;
    }
  };
  stage.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = artPoint({ clientX: (a!.x + b!.x) / 2, clientY: (a!.y + b!.y) / 2 });
      zoomTo((pinchScale * dist) / pinchStart, mid.x, mid.y);
    } else if (scale > 1) {
      stage.dataset.dragging = 'true';
      tx += dx;
      ty += dy;
      apply();
    }
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.delete(e.pointerId);
    stage.dataset.dragging = 'false';
    if (e.type === 'pointerup' && !moved && pointers.size === 0) {
      // Tap / click toggles zoom at that point; on touch, a double tap does.
      const now = Date.now();
      const isTouch = e.pointerType === 'touch';
      if (!isTouch || now - lastTap < 300) {
        const { x, y } = artPoint(e);
        zoomTo(scale > 1 ? 1 : 2.5, x, y);
      }
      lastTap = now;
    }
  };

  dialog.addEventListener('close', () => {
    // Return to the slide that was being viewed in the lightbox.
    if (lbIndex !== index) go(lbIndex);
  });
}
