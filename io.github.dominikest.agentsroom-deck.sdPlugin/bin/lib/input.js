'use strict';

// Node side of the Windows input helper (bin/native/win-input.ps1).
// One long-lived PowerShell process, started at plugin launch so the first key
// press is instant; requests are serialised and answered line by line.

const { spawn } = require('node:child_process');
const path = require('node:path');
const readline = require('node:readline');
const log = require('./log');
const { parseChord } = require('./keys');

const APP_EXE = 'AgentsRoom';
const HELPER = path.join(__dirname, '..', 'native', 'win-input.ps1');
const REQUEST_TIMEOUT_MS = 5000;
const DRY_RUN = process.env.AGENTSROOM_DECK_DRYRUN === '1';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class InputHelper {
  constructor() {
    this.proc = null;
    this.ready = null;
    this.nextId = 1;
    this.pending = new Map();
    this.restarts = 0;
    this.stopping = false;
  }

  start() {
    if (DRY_RUN) return;
    if (process.platform !== 'win32') {
      this.ready = Promise.reject(new Error('Tastatursteuerung gibt es nur unter Windows.'));
      this.ready.catch(() => {});
      return;
    }
    this.ready = new Promise((resolve, reject) => {
      const proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', HELPER],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
      );
      this.proc = proc;
      let isReady = false;
      const rl = readline.createInterface({ input: proc.stdout });
      rl.on('line', (line) => {
        line = line.trim();
        if (!isReady) {
          if (line === 'ready') {
            isReady = true;
            this.restarts = 0;
            log.info('input helper ready');
            resolve();
          }
          return;
        }
        const sp = line.indexOf(' ');
        const id = sp < 0 ? line : line.slice(0, sp);
        const rest = sp < 0 ? '' : line.slice(sp + 1);
        const p = this.pending.get(id);
        if (!p) return;
        this.pending.delete(id);
        clearTimeout(p.timer);
        if (rest.startsWith('ok')) p.resolve(rest.slice(2).trim());
        else p.reject(new Error(rest.replace(/^err\s*/, '') || 'helper error'));
      });
      proc.stderr.on('data', (d) => log.warn('input helper stderr:', d.toString().trim()));
      proc.on('error', (e) => {
        log.error('input helper failed to start', e);
        if (!isReady) reject(e);
      });
      proc.on('exit', (code) => {
        log.warn('input helper exited with code', code);
        for (const [, p] of this.pending) {
          clearTimeout(p.timer);
          p.reject(new Error('Eingabe-Helfer beendet'));
        }
        this.pending.clear();
        if (!isReady) reject(new Error(`Eingabe-Helfer startet nicht (Code ${code})`));
        this.proc = null;
        if (!this.stopping && this.restarts < 5) {
          this.restarts++;
          setTimeout(() => this.start(), 1000 * this.restarts);
        }
      });
    });
    this.ready.catch(() => {});
  }

  async request(verb, arg = '') {
    if (DRY_RUN) {
      // Test seam: record instead of touching the keyboard.
      log.info(`[dry-run] ${verb} ${arg}`.trim());
      return verb === 'focus' ? 'already' : verb === 'isfg' ? '1' : '';
    }
    if (!this.ready) this.start();
    await this.ready;
    if (!this.proc) throw new Error('Eingabe-Helfer nicht verfügbar');
    const id = String(this.nextId++);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Zeitüberschreitung bei "${verb}"`));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      this.proc.stdin.write(`${id} ${verb}${arg ? ' ' + arg : ''}\n`);
    });
  }

  // --- the verbs the actions use -------------------------------------------

  /** Brings AgentsRoom to the foreground. Resolves true when it already was. */
  async focusApp() {
    const res = await this.request('focus', APP_EXE);
    if (res === 'already') return true;
    await sleep(120); // let Chromium hand keyboard focus to the window
    return false;
  }

  async isAppForeground() {
    return (await this.request('isfg', APP_EXE)) === '1';
  }

  async tap(chord) {
    await this.request('tap', parseChord(chord).join(','));
  }

  async down(chord) {
    await this.request('down', parseChord(chord).join(','));
  }

  async up(chord) {
    const vks = parseChord(chord);
    vks.reverse();
    await this.request('up', vks.join(','));
  }

  async type(text) {
    await this.request('type', Buffer.from(String(text), 'utf8').toString('base64'));
  }

  async openLink(url) {
    if (!/^agentsroom:\/\/(agent|project|ticket)\/[A-Za-z0-9._:-]{1,200}$/.test(url)) {
      throw new Error('Ungültiger AgentsRoom-Link');
    }
    await this.request('open', url);
  }

  async releaseAll() {
    try {
      await this.request('releaseall');
    } catch {
      /* helper gone: its own exit handler released the keys */
    }
  }

  stop() {
    this.stopping = true;
    if (this.proc) {
      try {
        this.proc.stdin.write('0 releaseall\n');
        this.proc.stdin.end();
      } catch {
        /* ignore */
      }
    }
  }
}

module.exports = { InputHelper, sleep };
