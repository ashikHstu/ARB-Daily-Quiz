// Line icons, drawn on a 24 x 24 grid. Use them in a template: ${icon('trash')}

import { html } from '../core/html.js';

const ICONS = {
  plus: html`<path d="M12 5v14M5 12h14"/>`,
  check: html`<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  cross: html`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  back: html`<path d="M14.5 5.5L8 12l6.5 6.5"/>`,
  copy: html`<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M15 5.5V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h.5"/>`,
  edit: html`<path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19 4 20zM14.5 6l3.5 3.5"/>`,
  trash: html`<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5"/>`,
  download: html`<path d="M12 4v11M7.5 10.8L12 15.2l4.5-4.4M5 19.5h14"/>`,
  search: html`<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>`,
};

export const icon = name => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
