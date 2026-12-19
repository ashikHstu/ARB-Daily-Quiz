// Safe HTML templates.
//
//   html`<b>${student.name}</b>`
//
// Every value is escaped, so a name or a question can never run as code on the page.
// Nested html`...` pieces and arrays of them are inserted as they are.
// null, undefined, true and false print nothing, which makes ${condition && html`...`} work.

class Html {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function print(value) {
  if (value === null || value === undefined || value === true || value === false) return '';
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(print).join('');
  return String(value).replace(/[&<>"']/g, character => ESCAPES[character]);
}

export function html(strings, ...values) {
  return new Html(strings.reduce((text, part, i) => text + print(values[i - 1]) + part));
}
