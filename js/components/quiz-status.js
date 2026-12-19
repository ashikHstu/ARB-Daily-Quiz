// The small label that says where a quiz stands.

import { html } from '../core/html.js';
import { statusOf } from '../logic/quiz-status.js';

const LABELS = { upcoming: 'Upcoming', live: 'Live', ended: 'Ended' };

export function statusTag(quiz) {
  const status = statusOf(quiz);
  return html`<span class="tag tag--${status}">${LABELS[status]}</span>`;
}
