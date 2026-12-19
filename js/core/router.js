// Opens the right screen for the address in the browser, such as  .../index.html#/teacher/students
//
// A screen is an async function. It gets the parts of the address (params and query together),
// loads what it needs and returns:
//
//   { title,          shown in the browser tab
//     html,           the content, made with html`...`
//     mount(root) }   optional: connect buttons and timers; may return a function that stops them
//
// Reload, back and forward all work because the address always says which screen is open.

import { APP_NAME } from '../settings.js';
import { html } from './html.js';
import { messageFor } from './errors.js';

let routes = [], homePath = () => '/', canOpen = () => true, afterOpening = () => {};
let page = null;             // the element screens are drawn in
let leave = null;            // stops the timers of the screen that is open
let visit = 0;               // counts openings, so a slow screen can't replace a newer one
let openPath = null;

export function startRouter(options) {
  ({ routes, homePath, canOpen, afterOpening, page } = options);
  window.addEventListener('hashchange', open);
  open();
}

/* ---------- moving around ----------
   Each of these returns a promise that is done when the new screen is open. Return it from the
   work of a form, and the form stays locked until then. */

export function go(path) {
  if (location.hash !== '#' + path) history.pushState(null, '', '#' + path);
  return open();
}

// Like go(), but the Back button skips the page we are leaving.
export function redirect(path) {
  history.replaceState(null, '', '#' + path);
  return open();
}

// Load and draw the current screen again.
export const refresh = () => open();

export const goHome = () => go(homePath());

/* ---------- finding and opening a screen ---------- */

// '/quiz/:quizId/standings' matches '/quiz/ab12/standings' and gives { quizId: 'ab12' }
function matchPath(pattern, path) {
  const names = [];
  const expression = pattern.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; });
  const found = path.match(new RegExp(`^${expression}$`));
  return found && Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(found[i + 1])]));
}

function findRoute(path) {
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params) return { route, params };
  }
  return null;
}

async function open() {
  const [path, search] = (location.hash.slice(1) || '/').split('?');
  const found = findRoute(path);
  if (!found || !canOpen(found.route)) return redirect(homePath());

  const turn = ++visit;
  const samePage = path === openPath;
  page.setAttribute('aria-busy', 'true');

  let screen;
  try {
    screen = await found.route.screen({ ...found.params, ...Object.fromEntries(new URLSearchParams(search)) });
  } catch (error) {
    console.error(error);
    screen = problemScreen(error);
  }
  if (turn !== visit || !screen) return;           // the person has moved on, or the screen sent them elsewhere

  leave?.();
  leave = null;
  openPath = path;
  afterOpening(path, samePage);
  document.title = `${screen.title} | ${APP_NAME}`;

  const root = document.createElement('div');
  root.className = `screen ${screen.className || ''}`;
  root.innerHTML = screen.html;
  page.replaceChildren(root);
  page.removeAttribute('aria-busy');
  if (!samePage) { window.scrollTo(0, 0); page.focus({ preventScroll: true }); }

  leave = screen.mount?.(root) || null;
}

function problemScreen(error) {
  return {
    title: 'This page didn’t open',
    className: 'screen--reading',
    html: html`
      <section class="sheet sheet--padded">
        <h1>This page didn’t open</h1>
        <p>${messageFor(error)}</p>
        <div class="actions">
          <button class="button" data-again>Try again</button>
          <a class="button button--outline" href="#/">Go to the start page</a>
        </div>
      </section>`,
    mount(root) { root.querySelector('[data-again]').onclick = refresh; },
  };
}
