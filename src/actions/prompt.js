'use strict';

// Sends a saved prompt ("continue", "run the tests", ...) to an agent.
//  - type    : types it into the focused agent (or the chosen one) and presses Enter.
//  - webhook : signed call to a webhook trigger with the "Existing project agent"
//              executor: the supported route, queued when the agent is busy.

const { BaseAction } = require('./base');
const { actionKey, C } = require('../lib/render');
const { sleep } = require('../lib/input');
const { sendPrompt } = require('../lib/webhook');
const log = require('../lib/log');
const { t } = require('../lib/i18n');

class PromptAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.prompt';
  }

  get defaults() {
    return {
      mode: 'type',
      text: '',
      pressEnter: true,
      projectId: '',
      projectName: '',
      agentId: '',
      agentName: '',
      webhookUrl: '',
      webhookSecret: '',
      label: '',
    };
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const s = k.settings;
    const ready = s.text && (s.mode !== 'webhook' || (s.webhookUrl && s.webhookSecret));
    this.setImage(
      context,
      actionKey({ iconName: 'send', label: s.label || t('prompt'), iconColor: ready ? C.accent : C.dim, fg: ready ? C.fg : C.dim }),
    );
  }

  async onKeyDown(ev) {
    const k = this.key(ev.context);
    const s = k.settings;
    if (!s.text) {
      this.sd.showAlert(ev.context);
      return this.flash(ev.context, { label: t('noText') });
    }
    try {
      if (s.mode === 'webhook') {
        const res = await sendPrompt({ url: s.webhookUrl, secret: s.webhookSecret, title: s.label, text: s.text });
        log.info('prompt webhook:', res.status);
        this.sd.showOk(ev.context);
        return;
      }

      if (s.agentId) {
        // Never type into an agent that shows a menu: a typed Enter would pick
        // the highlighted answer of a permission prompt.
        const snap = await this.hub.snapshot().catch(() => null);
        if (snap && snap.ok && s.projectId) {
          const agents = await this.api.agents(s.projectId).catch(() => []);
          const a = agents.find((x) => x.id === s.agentId);
          if (a && a.status === 'waiting_input') {
            this.sd.showAlert(ev.context);
            return this.flash(ev.context, { label: t('agentWaiting'), iconName: 'bell', bg: C.redDark });
          }
        }
        await this.input.openLink(`agentsroom://agent/${s.agentId}`);
        await sleep(400);
      }
      await this.input.focusApp();
      await this.input.type(s.text);
      if (s.pressEnter) {
        await sleep(60);
        await this.input.tap('Enter');
      }
      this.sd.showOk(ev.context);
    } catch (e) {
      this.fail(ev.context, e);
    }
  }
}

module.exports = { PromptAction };
