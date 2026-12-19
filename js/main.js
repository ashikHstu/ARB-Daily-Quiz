// Starts the app: wait until we know who is logged in, then open the page in the address bar.

import './core/firebase.js';             // first, because it is the largest download
import { $ } from './core/dom.js';
import { html } from './core/html.js';
import { messageFor } from './core/errors.js';
import { startRouter, refresh } from './core/router.js';
import { watchSession } from './session.js';
import { routes, homePath, canOpen } from './routes.js';
import { closeDialog } from './components/dialog.js';
import { drawHeader } from './components/header.js';

const page = $('#app');
let started = false;

function afterOpening(path, samePage) {
  if (!samePage) closeDialog();
  drawHeader(path);
}

watchSession(
  function sessionChanged() {
    if (started) return refresh();          // someone logged in or out; the router finds the right page
    started = true;
    startRouter({ routes, homePath, canOpen, afterOpening, page });
  },
  function sessionFailed(error) {
    console.error(error);
    page.innerHTML = html`
      <section class="sheet sheet--padded screen--reading">
        <h1>The app couldn’t start</h1>
        <p>${messageFor(error)}</p>
        <button class="button" type="button">Try again</button>
      </section>`;
    $('button', page).onclick = () => location.reload();
  },
);
