'use strict';

// Live counter of agents waiting for you (all open projects, other computers
// included). Press: bring AgentsRoom forward and jump to the oldest waiting
// agent (Ctrl+Shift+I).

const { BaseAction } = require('./base');
const { counterKey, C } = require('../lib/render');
const { t } = require('../lib/i18n');

class InboxAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.inbox';
  }

  get defaults() {
    return { shortcut: 'Ctrl+Shift+I' };
  }

  statusOptions() {
    return {};
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const snap = this.hub.last;
    if (!snap.ok) {
      const starting = snap.error && snap.error.code === 'starting';
      return this.setImage(
        context,
        counterKey({ count: '–', caption: starting ? t('connecting') : snap.error.code === 'api_off' ? t('apiOff') : t('appClosed'), secondary: t('inbox'), bg: C.bg, fg: C.dim }),
      );
    }
    const { waiting_input: waiting, busy } = snap.totals;
    this.setImage(
      context,
      counterKey({
        count: String(waiting),
        caption: t('waiting'),
        secondary: t('nWorking', { n: busy }),
        bg: waiting > 0 ? C.red : C.bg,
        fg: waiting > 0 ? C.fg : C.dim,
      }),
    );
  }

  async onKeyDown(ev) {
    const s = this.key(ev.context).settings;
    try {
      await this.input.focusApp();
      await this.input.tap(s.shortcut);
    } catch (e) {
      this.fail(ev.context, e);
    }
  }
}

module.exports = { InboxAction };
