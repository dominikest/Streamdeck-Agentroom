'use strict';

// Answers the permission prompt of the agent that has been waiting the longest:
// AgentsRoom's "jump to oldest waiting agent" shortcut (Ctrl+Shift+I) puts the
// focus in that agent's terminal, then one key answers the CLI's menu.
//
// Safety: by default it only acts when the Local status API reports at least one
// agent in "waiting_input". Without that check, the answer key could land in an
// ordinary composer. The default answer is "1" (not Enter) for the same reason:
// a stray "1" is visible in a draft, a stray Enter would send it.

const { BaseAction } = require('./base');
const { actionKey, C } = require('../lib/render');
const { sleep } = require('../lib/input');
const { t } = require('../lib/i18n');

const ANSWERS = {
  yes: { key: '1', labelKey: 'yes', icon: 'check' },
  always: { key: '2', labelKey: 'always', icon: 'checkAll' },
  no: { key: 'Esc', labelKey: 'no', icon: 'cross' },
  enter: { key: 'Enter', labelKey: 'confirm', icon: 'check' },
};

class ApproveAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.approve';
  }

  get defaults() {
    return { answer: 'yes', customKey: '', inboxShortcut: 'Ctrl+Shift+I', requireWaiting: true, label: '' };
  }

  statusOptions() {
    return {}; // totals only
  }

  answer(s) {
    if (s.answer === 'custom') return { key: s.customKey, label: s.label || s.customKey || t('answer'), icon: 'keyboard' };
    const a = ANSWERS[s.answer] || ANSWERS.yes;
    return { key: a.key, label: t(a.labelKey), icon: a.icon };
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const s = k.settings;
    const a = this.answer(s);
    const snap = this.hub.last;
    const waiting = snap.ok ? snap.totals.waiting_input : null;
    const isNo = s.answer === 'no';
    const active = waiting > 0 || (!snap.ok && !s.requireWaiting);
    this.setImage(
      context,
      actionKey({
        iconName: a.icon,
        label: (s.label || a.label) + (waiting > 0 ? ` (${waiting})` : ''),
        bg: active ? (isNo ? C.redDark : C.greenDark) : C.bg,
        iconColor: active ? C.fg : C.dim,
        fg: active ? C.fg : C.dim,
        border: waiting > 0 ? (isNo ? C.red : C.green) : null,
      }),
    );
  }

  async onKeyDown(ev) {
    const k = this.key(ev.context);
    const s = k.settings;
    const a = this.answer(s);
    try {
      if (s.requireWaiting) {
        const snap = await this.hub.snapshot();
        if (!snap.ok) {
          this.sd.showAlert(ev.context);
          return this.flash(ev.context, { label: t('apiOff'), iconName: 'off' });
        }
        if (snap.totals.waiting_input === 0) {
          this.sd.showAlert(ev.context);
          return this.flash(ev.context, { label: t('noneWaiting'), iconName: 'bell', bg: C.bg });
        }
      }
      await this.input.focusApp();
      await this.input.tap(s.inboxShortcut);
      await sleep(450); // AgentsRoom switches to the agent and focuses its terminal
      await this.input.tap(a.key);
      this.sd.showOk(ev.context);
      setTimeout(() => this.hub.poll(), 1200);
    } catch (e) {
      this.fail(ev.context, e);
    }
  }
}

module.exports = { ApproveAction };
