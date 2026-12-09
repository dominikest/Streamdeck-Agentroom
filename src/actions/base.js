'use strict';

const log = require('../lib/log');
const { actionKey, C } = require('../lib/render');
const { t } = require('../lib/i18n');

/**
 * Shared plumbing for every action: one instance per action type, many keys
 * (contexts). Subclasses define `uuid`, `defaults` and the event hooks they need.
 */
class BaseAction {
  constructor(deps) {
    this.sd = deps.sd;
    this.input = deps.input;
    this.hub = deps.hub;
    this.api = deps.api;
    this.keys = new Map(); // context -> { settings, state, lastImage }
  }

  get uuid() {
    throw new Error('uuid missing');
  }

  get defaults() {
    return {};
  }

  /** Whether this action shows live status (subscribes to the StatusHub). */
  statusOptions(/* settings */) {
    return null;
  }

  key(context) {
    let k = this.keys.get(context);
    if (!k) {
      k = { settings: { ...this.defaults }, state: {}, lastImage: null };
      this.keys.set(context, k);
    }
    return k;
  }

  merge(settings) {
    return { ...this.defaults, ...(settings || {}) };
  }

  setImage(context, image) {
    const k = this.key(context);
    if (k.lastImage === image) return;
    k.lastImage = image;
    this.sd.setImage(context, image);
  }

  /** Short feedback text on the key, then back to the normal image. */
  flash(context, { iconName = 'off', label, bg = C.amberDark, ms = 1600 }) {
    const k = this.key(context);
    clearTimeout(k.state.flashTimer);
    this.setImage(context, actionKey({ iconName, label, bg, iconColor: C.fg }));
    k.state.flashTimer = setTimeout(() => {
      k.state.flashTimer = null;
      this.render(context);
    }, ms);
  }

  fail(context, err, label) {
    log.warn(`${this.uuid}: ${err && err.message ? err.message : err}`);
    this.sd.showAlert(context);
    this.flash(context, { label: label || shortError(err) });
  }

  // --- Stream Deck events ---------------------------------------------------

  async onWillAppear(ev) {
    const k = this.key(ev.context);
    const incoming = (ev.payload && ev.payload.settings) || {};
    k.settings = this.merge(incoming);
    if (Object.keys(incoming).length === 0) this.sd.setSettings(ev.context, k.settings);
    this.sd.setTitle(ev.context, '');
    this.resubscribe(ev.context);
    this.render(ev.context);
  }

  async onWillDisappear(ev) {
    const k = this.keys.get(ev.context);
    if (k) clearTimeout(k.state.flashTimer);
    this.hub.unsubscribe(ev.context);
    await this.onGone(ev.context);
    this.keys.delete(ev.context);
  }

  async onGone(/* context */) {}

  async onDidReceiveSettings(ev) {
    const k = this.key(ev.context);
    k.settings = this.merge(ev.payload && ev.payload.settings);
    k.lastImage = null;
    this.resubscribe(ev.context);
    this.render(ev.context);
  }

  resubscribe(context) {
    const opts = this.statusOptions(this.key(context).settings);
    if (opts) this.hub.subscribe(context, opts);
    else this.hub.unsubscribe(context);
  }

  async onKeyDown(/* ev */) {}
  async onKeyUp(/* ev */) {}

  async onSendToPlugin(ev) {
    const msg = ev.payload || {};
    const reply = (payload) => this.sd.sendToPropertyInspector(this.uuid, ev.context, payload);
    if (msg.type === 'getSettings') {
      // The inspector renders from the plugin's merged settings, so defaults
      // live in one place (the action class).
      reply({ type: 'settings', settings: this.key(ev.context).settings });
    } else if (msg.type === 'getStatus') {
      const snap = await this.hub.snapshot();
      reply({ type: 'status', ok: snap.ok, error: snap.error, totals: snap.totals });
    } else if (msg.type === 'getProjects') {
      try {
        const projects = await this.api.projects();
        reply({ type: 'projects', ok: true, projects: projects.map((p) => ({ id: p.id, name: p.name, path: p.path })) });
      } catch (e) {
        reply({ type: 'projects', ok: false, error: { code: e.code, message: e.message }, projects: [] });
      }
    } else if (msg.type === 'getAgents' && typeof msg.projectId === 'string') {
      try {
        const agents = await this.api.agents(msg.projectId);
        reply({
          type: 'agents',
          ok: true,
          projectId: msg.projectId,
          agents: agents.map((a) => ({ id: a.id, name: a.name || a.sessionTitle || a.id, role: a.role, status: a.status, machine: a.machine, temporary: a.temporary })),
        });
      } catch (e) {
        reply({ type: 'agents', ok: false, projectId: msg.projectId, error: { code: e.code, message: e.message }, agents: [] });
      }
    }
  }

  /** Called with every StatusHub update for keys that subscribed. */
  onStatus(context /* , snapshot */) {
    this.render(context);
  }

  render(/* context */) {}
}

function shortError(err) {
  const code = err && err.code;
  const msg = (err && err.message) || String(err);
  if (code === 'api_off') return t('apiOff');
  if (code === 'unreachable') return t('appClosed');
  if (code === 'bad_chord') return t('checkShortcut');
  if (/window_not_found/.test(msg)) return t('appNotOpen');
  if (/focus_refused/.test(msg)) return t('focusRefused');
  return t('error');
}

module.exports = { BaseAction, shortError };
