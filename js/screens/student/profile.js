// Asks a new student for the name and roll that are missing from their account.

import { $ } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { goHome } from '../../core/router.js';
import { session } from '../../session.js';
import { completeProfile } from '../../data/accounts.js';
import { bindForm, field, problemBox } from '../../components/forms.js';

export const profileScreen = () => ({
  title: 'Complete your profile',
  className: 'screen--reading',
  html: html`
    <section class="sheet sheet--padded">
      <h1>Complete your profile</h1>
      <p class="lead">Your teacher finds you in the standings by your name and roll.</p>
      <form>
        <div class="field-pair">
          ${field('Full name', { name: 'name', value: session.profile.name || '', required: true, maxlength: 60, autocomplete: 'name' })}
          ${field('Roll', { name: 'roll', required: true, maxlength: 20, autocomplete: 'off' })}
        </div>
        ${problemBox}
        <button class="button" type="submit">Save profile</button>
      </form>
    </section>`,
  mount(root) {
    bindForm($('form', root), async values => {
      session.profile = await completeProfile(session.user, values);
      return goHome();
    });
  },
});
