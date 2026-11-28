/** Inline stroke icons (24×24, currentColor). Always decorative: pair with text or aria-label. */
const p = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;

export const icon = {
  bag: p('<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  close: p('<path d="M6 6l12 12M18 6 6 18"/>'),
  plus: p('<path d="M12 5v14M5 12h14"/>'),
  minus: p('<path d="M5 12h14"/>'),
  trash: p('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  left: p('<path d="m15 5-7 7 7 7"/>'),
  right: p('<path d="m9 5 7 7-7 7"/>'),
  arrow: p('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  zoomIn: p('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M11 8v6M8 11h6"/>'),
  zoomOut: p('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M8 11h6"/>'),
  expand: p('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  check: p('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  alert: p('<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
  info: p('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
  bell: p('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0"/>'),
  truck: p('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  filter: p('<path d="M4 6h16M7 12h10M10 18h4"/>'),
  grid: p('<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>'),
  list: p('<rect x="4" y="4.5" width="5" height="5" rx="1"/><rect x="4" y="14.5" width="5" height="5" rx="1"/><path d="M12 6h8M12 9h5M12 16h8M12 19h5"/>'),
  refresh: p('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'),
  flame: p('<path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.6 3-5.5 3.6-9.3 2.5 1.6 3.4 3.6 3.2 5.6 1.2-.6 2-1.8 2.2-3.3 2.3 1.9 3.9 4.5 3.9 7.1C18.4 18.4 16 21 12 21Z"/>'),
  cloudOff: p('<path d="M3 3l18 18M8.5 7.6A6 6 0 0 1 17.8 11 4 4 0 0 1 20 18M16 19H7a4.5 4.5 0 0 1-1.4-8.8"/>'),
};
