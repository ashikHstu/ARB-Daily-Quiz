// A dialog with a title, some content and two buttons.
//
//   const deleted = await openDialog({
//     title: 'Delete this quiz?', body: 'It can’t be undone.',
//     submit: 'Delete quiz', danger: true,
//     work: () => deleteQuiz(quiz.id),
//   });
//
// `work(values)` runs when the person presses the main button. The dialog stays open until it is
// done, can't be cancelled meanwhile, and explains what went wrong if it fails. The result is true
// when the work was done and false when the person cancelled.

import { $ } from '../core/dom.js';
import { html } from '../core/html.js';
import { bindForm, problemBox } from './forms.js';

let close = () => {};

// Closes the dialog that is open, if there is one, as if it was cancelled.
export const closeDialog = () => close();

export function openDialog({ title, body, submit, cancel = 'Cancel', danger = false, work = () => {} }) {
  closeDialog();
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = html`
    <form class="dialog__form">
      <h2 id="dialog-title">${title}</h2>
      ${typeof body === 'string' ? html`<p>${body}</p>` : body}
      ${problemBox}
      <div class="actions">
        <button class="button ${danger && 'button--danger'}" type="submit">${submit}</button>
        <button class="button button--outline" type="button" data-cancel>${cancel}</button>
      </div>
    </form>`;

  return new Promise(resolve => {
    const finish = done => {
      close = () => {};
      dialog.close?.();
      dialog.remove();
      resolve(done);
    };
    close = () => finish(false);
    const cancelUnlessWorking = () => { if (!$('[type=submit]', dialog).disabled) close(); };
    $('[data-cancel]', dialog).onclick = cancelUnlessWorking;
    dialog.addEventListener('cancel', event => { event.preventDefault(); cancelUnlessWorking(); });    // the Esc key
    bindForm($('form', dialog), async values => { await work(values); finish(true); });

    document.body.append(dialog);
    if (dialog.showModal) dialog.showModal();
    else dialog.classList.add('dialog--old');      // phones from before 2022 don't know <dialog>
    if (danger) $('[data-cancel]', dialog).focus();
  });
}
