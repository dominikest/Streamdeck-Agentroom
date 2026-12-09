'use strict';

// One agent on one key: live status colour, press to open its console
// (agentsroom://agent/<id>). Optional: keep the key held to dictate straight
// into that agent (push-to-talk), so "talk to agent X" is a single key.

const { BaseAction } = require('./base');
const { statusKey, actionKey, agentStatusStyle, C } = require('../lib/render');
const { sleep } = require('../lib/input');
const log = require('../lib/log');
const { t } = require('../lib/i18n');

const HOLD_THRESHOLD_MS = 450;
const MIN_HOLD_MS = 800;
const MAX_HOLD_MS = 5 * 60 * 1000;

class AgentAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.agent';
  }

  get defaults() {
    return { projectId: '', projectName: '', agentId: '', agentName: '', label: '', holdToDictate: true, dictateShortcut: 'Ctrl+Shift+D' };
  }

  statusOptions(s) {
    return s.projectId ? { agentsOfProject: s.projectId } : {};
  }

  findAgent(s) {
    const list = this.hub.last.agentsByProject[s.projectId];
    if (!Array.isArray(list)) return null;
    return list.find((a) => a.id === s.agentId) || null;
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const s = k.settings;
    if (!s.agentId) {
      return this.setImage(context, actionKey({ iconName: 'agent', label: t('pickAgent'), iconColor: C.dim, fg: C.dim }));
    }
    const name = s.label || s.agentName || t('agent');
    if (k.state.holding) {
      return this.setImage(context, actionKey({ iconName: 'micOn', label: name, bg: C.redDark, iconColor: C.fg, border: C.red }));
    }
    const snap = this.hub.last;
    if (!snap.ok) {
      return this.setImage(context, statusKey({ name, status: snap.error && snap.error.code === 'api_off' ? t('apiOff') : '…', bg: C.bg, band: C.grey }));
    }
    const agent = this.findAgent(s);
    const st = agentStatusStyle(agent ? agent.status : 'offline');
    const status = agent && agent.machine && agent.local === false ? `${st.label} ↗` : st.label;
    this.setImage(context, statusKey({ name, status: agent ? status : t('notFound'), bg: st.bg, band: st.band }));
  }

  async onKeyDown(ev) {
    const k = this.key(ev.context);
    const s = k.settings;
    if (!s.agentId) {
      this.sd.showAlert(ev.context);
      return;
    }
    k.state.keyIsDown = true;
    k.state.pressedAt = Date.now();
    try {
      await this.input.openLink(`agentsroom://agent/${s.agentId}`);
      await sleep(250);
      await this.input.focusApp();
    } catch (e) {
      k.state.keyIsDown = false;
      return this.fail(ev.context, e);
    }
    if (!s.holdToDictate) return;

    const waitLeft = HOLD_THRESHOLD_MS - (Date.now() - k.state.pressedAt);
    if (waitLeft > 0) await sleep(waitLeft);
    if (!k.state.keyIsDown) return; // a short press: navigation only
    k.state.chain = (async () => {
      await sleep(150); // the agent's pane has just been focused by the link
      await this.input.down(s.dictateShortcut);
      k.state.holding = true;
      k.state.heldChord = s.dictateShortcut;
      k.state.downAt = Date.now();
      k.state.safety = setTimeout(() => this.release(ev.context).catch(() => {}), MAX_HOLD_MS);
      this.render(ev.context);
    })();
    try {
      await k.state.chain;
    } catch (e) {
      this.fail(ev.context, e);
    }
    // keyUp may have arrived while we were pressing: release now.
    if (!k.state.keyIsDown) await this.release(ev.context);
  }

  async onKeyUp(ev) {
    const k = this.key(ev.context);
    k.state.keyIsDown = false;
    if (k.state.chain) {
      try {
        await k.state.chain;
      } catch {
        /* reported */
      }
    }
    await this.release(ev.context);
  }

  async release(context) {
    const k = this.keys.get(context);
    if (!k || !k.state.holding) return;
    const heldFor = Date.now() - k.state.downAt;
    if (heldFor < MIN_HOLD_MS) await sleep(MIN_HOLD_MS - heldFor);
    if (!k.state.holding) return;
    k.state.holding = false;
    k.state.chain = null;
    clearTimeout(k.state.safety);
    try {
      await this.input.up(k.state.heldChord);
    } catch (e) {
      log.warn('agent: key release failed, releasing all', e.message);
      await this.input.releaseAll();
    }
    this.render(context);
  }

  async onGone(context) {
    const k = this.keys.get(context);
    if (k && k.state.holding) {
      k.state.downAt = 0;
      await this.release(context);
    }
  }
}

module.exports = { AgentAction };
