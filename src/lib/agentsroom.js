'use strict';

// Client of AgentsRoom's "Local status API" (Settings > Dev tools > Local status
// API). Loopback only, versioned under /v1/, read-only except notifications.
// Address and token are published in ~/.agentsroom/local-api.json; port and token
// change at every app start, so the file is re-read on any 401 / refused call.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const log = require('./log');

const DISCOVERY_FILE = path.join(os.homedir(), '.agentsroom', 'local-api.json');
const POLL_MS = 1500;

class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

class LocalApi {
  constructor() {
    this.conf = null;
  }

  readDiscovery() {
    let raw;
    try {
      raw = fs.readFileSync(DISCOVERY_FILE, 'utf8');
    } catch {
      this.conf = null;
      throw new ApiError('api_off', 'Status-API aus (AgentsRoom > Einstellungen > Dev tools > Local status API)');
    }
    const conf = JSON.parse(raw);
    if (typeof conf.url !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(conf.url) || typeof conf.token !== 'string') {
      throw new ApiError('bad_discovery', 'local-api.json hat ein unerwartetes Format');
    }
    this.conf = conf;
    return conf;
  }

  async get(pathAndQuery, retry = true) {
    const conf = this.conf || this.readDiscovery();
    let res;
    try {
      res = await fetch(conf.url + pathAndQuery, {
        headers: { Authorization: `Bearer ${conf.token}` },
        signal: AbortSignal.timeout(3000),
      });
    } catch (e) {
      this.conf = null;
      if (retry) return this.get(pathAndQuery, false);
      throw new ApiError('unreachable', 'AgentsRoom antwortet nicht (App geschlossen?)');
    }
    if (res.status === 401 && retry) {
      this.conf = null;
      return this.get(pathAndQuery, false);
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const code = body && body.error && body.error.code;
      throw new ApiError(code || `http_${res.status}`, (body && body.error && body.error.message) || `HTTP ${res.status}`);
    }
    return body;
  }

  async projects() {
    const body = await this.get('/v1/projects?include=remote');
    return Array.isArray(body.projects) ? body.projects : [];
  }

  async agents(projectId) {
    const body = await this.get(`/v1/agents?project=${encodeURIComponent(projectId)}&include=remote`);
    return Array.isArray(body.agents) ? body.agents : [];
  }
}

/**
 * Polls the API while at least one status key is on screen and emits "update"
 * with { ok, error, projects, agentsByProject, totals }.
 */
class StatusHub extends EventEmitter {
  constructor(api) {
    super();
    this.api = api;
    this.subscribers = new Map(); // context -> { projectId? , wantsAgents }
    this.timer = null;
    this.last = { ok: false, error: { code: 'starting', message: 'Verbinde …' }, projects: [], agentsByProject: {}, totals: emptyTotals() };
    this.inFlight = false;
  }

  subscribe(context, opts = {}) {
    this.subscribers.set(context, opts);
    if (!this.timer) {
      this.timer = setInterval(() => this.poll(), POLL_MS);
    }
    this.poll();
  }

  unsubscribe(context) {
    this.subscribers.delete(context);
    if (this.subscribers.size === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async poll() {
    if (this.inFlight) return;
    this.inFlight = true;
    try {
      const projects = await this.api.projects();
      const wanted = new Set();
      for (const opts of this.subscribers.values()) {
        if (opts.agentsOfProject) wanted.add(opts.agentsOfProject);
      }
      const agentsByProject = {};
      await Promise.all(
        [...wanted].map(async (pid) => {
          try {
            agentsByProject[pid] = await this.api.agents(pid);
          } catch (e) {
            agentsByProject[pid] = { error: { code: e.code || 'error', message: e.message } };
          }
        }),
      );
      const totals = emptyTotals();
      for (const p of projects) addCounts(totals, p.agentStatusCounts);
      this.last = { ok: true, error: null, projects, agentsByProject, totals };
    } catch (e) {
      if (!this.last.error || this.last.error.code !== e.code) log.warn('status poll failed:', e.code || '', e.message);
      this.last = { ok: false, error: { code: e.code || 'error', message: e.message }, projects: [], agentsByProject: {}, totals: emptyTotals() };
    } finally {
      this.inFlight = false;
    }
    this.emit('update', this.last);
  }

  /** Fresh read for one-shot checks (approve button). */
  async snapshot() {
    await this.poll();
    return this.last;
  }
}

function emptyTotals() {
  return { waiting_input: 0, busy: 0, idle: 0, other: 0 };
}

function addCounts(totals, counts) {
  if (!counts || typeof counts !== 'object') return;
  for (const [k, v] of Object.entries(counts)) {
    const n = Number(v) || 0;
    if (k === 'waiting_input' || k === 'busy' || k === 'idle') totals[k] += n;
    else if (k !== 'offline') totals.other += n;
  }
}

module.exports = { LocalApi, StatusHub, ApiError, DISCOVERY_FILE };
