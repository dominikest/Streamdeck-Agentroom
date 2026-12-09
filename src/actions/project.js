'use strict';

// One project on one key: how many of its agents work / wait, press to switch
// AgentsRoom to it (agentsroom://project/<id>).

const { BaseAction } = require('./base');
const { statusKey, actionKey, C } = require('../lib/render');
const { sleep } = require('../lib/input');
const { t } = require('../lib/i18n');

class ProjectAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.project';
  }

  get defaults() {
    return { projectId: '', projectName: '', label: '' };
  }

  statusOptions() {
    return {};
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const s = k.settings;
    if (!s.projectId) {
      return this.setImage(context, actionKey({ iconName: 'folder', label: t('pickProject'), iconColor: C.dim, fg: C.dim }));
    }
    const name = s.label || s.projectName || t('project');
    const snap = this.hub.last;
    if (!snap.ok) {
      return this.setImage(context, statusKey({ name, status: snap.error && snap.error.code === 'api_off' ? t('apiOff') : '…', bg: C.bg, band: C.grey, iconName: 'folder' }));
    }
    const p = snap.projects.find((x) => x.id === s.projectId);
    if (!p) return this.setImage(context, statusKey({ name, status: t('notOpen'), bg: C.bg, band: C.grey, iconName: 'folder' }));
    const c = p.agentStatusCounts || {};
    const waiting = Number(c.waiting_input) || 0;
    const busy = Number(c.busy) || 0;
    if (waiting > 0) {
      return this.setImage(context, statusKey({ name, status: t('nWaiting', { n: waiting }), bg: C.redDark, band: C.red, iconName: 'folder', badge: String(waiting) }));
    }
    if (busy > 0) {
      return this.setImage(context, statusKey({ name, status: t('nWorking', { n: busy }), bg: C.blueDark, band: C.blue, iconName: 'folder' }));
    }
    this.setImage(context, statusKey({ name, status: t('quiet'), bg: C.bg, band: C.grey, iconName: 'folder' }));
  }

  async onKeyDown(ev) {
    const s = this.key(ev.context).settings;
    if (!s.projectId) return this.sd.showAlert(ev.context);
    try {
      await this.input.openLink(`agentsroom://project/${s.projectId}`);
      await sleep(250);
      await this.input.focusApp();
    } catch (e) {
      this.fail(ev.context, e);
    }
  }
}

module.exports = { ProjectAction };
