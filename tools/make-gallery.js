'use strict';

// Renders the Elgato Marketplace gallery images (1920 x 960 PNG) into
// marketplace/gallery/. Every key on them is drawn by the plugin's own renderer
// (src/lib/render.js) in English, and the settings image is the real property
// inspector (ui/inspector.*), fed with invented sample data.
// Uses headless Microsoft Edge (installed with Windows).
//   node tools/make-gallery.js

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const i18n = require('../src/lib/i18n');
const { actionKey, counterKey, statusKey, agentStatusStyle, C } = require('../src/lib/render');

i18n.setLanguage('en');
const t = i18n.t;

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'marketplace', 'gallery');
const UI = path.join(ROOT, 'io.github.dominikest.agentsroom-deck.sdPlugin', 'ui');
const W = 1920;
const H = 960;

// --- keys, exactly as the plugin draws them ---------------------------------
const agent = (name, status, remote = false) => {
  const st = agentStatusStyle(status);
  return statusKey({ name, status: remote ? `${st.label} ↗` : st.label, bg: st.bg, band: st.band });
};
const K = {
  dictate: actionKey({ iconName: 'mic', label: t('dictate') }),
  recording: actionKey({ iconName: 'micOn', label: t('recording'), bg: C.redDark, iconColor: C.fg, border: C.red }),
  send: actionKey({ iconName: 'enter', label: t('send'), bg: C.greenDark, iconColor: C.fg, border: C.green }),
  countdown: actionKey({ iconName: 'enter', label: t('sendIn', { n: 3 }), bg: C.blueDark, iconColor: C.fg, border: C.blue }),
  sendKey: actionKey({ iconName: 'enter', label: t('send') }),
  yes: actionKey({ iconName: 'check', label: `${t('yes')} (2)`, bg: C.greenDark, iconColor: C.fg, border: C.green }),
  always: actionKey({ iconName: 'checkAll', label: `${t('always')} (2)`, bg: C.greenDark, iconColor: C.fg, border: C.green }),
  no: actionKey({ iconName: 'cross', label: `${t('no')} (2)`, bg: C.redDark, iconColor: C.fg, border: C.red }),
  yesIdle: actionKey({ iconName: 'check', label: t('yes'), iconColor: C.dim, fg: C.dim }),
  inbox: counterKey({ count: '2', caption: t('waiting'), secondary: t('nWorking', { n: 3 }), bg: C.red }),
  inboxIdle: counterKey({ count: '0', caption: t('waiting'), secondary: t('nWorking', { n: 1 }), bg: C.bg, fg: C.dim }),
  frontend: agent('Frontend', 'waiting_input'),
  backend: agent('Backend', 'busy'),
  tests: agent('Tests', 'idle'),
  docs: agent('Docs', 'rate_limited'),
  laptop: agent('Reviewer', 'busy', true),
  offline: agent('Mobile', 'offline'),
  webapp: statusKey({ name: 'Web App', status: t('nWaiting', { n: 2 }), bg: C.redDark, band: C.red, iconName: 'folder', badge: '2' }),
  api: statusKey({ name: 'API', status: t('nWorking', { n: 3 }), bg: C.blueDark, band: C.blue, iconName: 'folder' }),
  site: statusKey({ name: 'Website', status: t('quiet'), bg: C.bg, band: C.grey, iconName: 'folder' }),
  prompt: actionKey({ iconName: 'send', label: 'Run tests' }),
  prompt2: actionKey({ iconName: 'send', label: 'Continue' }),
  screenshot: actionKey({ iconName: 'capture', label: t('screenshot') }),
  voice: actionKey({ iconName: 'wave', label: t('voice') }),
  search: actionKey({ iconName: 'search', label: t('preset.palette') }),
  esc: actionKey({ iconName: 'cross', label: 'Esc' }),
};

// --- page frame ---------------------------------------------------------------
const CSS = `
*{box-sizing:border-box}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{font-family:'Segoe UI',Arial,sans-serif;color:#ececf0;
  background:radial-gradient(1100px 700px at 82% 18%,rgba(255,153,102,.16),transparent 60%),
             radial-gradient(900px 600px at 8% 100%,rgba(48,118,214,.14),transparent 60%),#121317}
.page{position:absolute;inset:0;padding:96px 120px;display:flex;flex-direction:column}
h1{margin:0;font-size:68px;font-weight:700;letter-spacing:-1px;line-height:1.05}
h1 em{font-style:normal;color:#ff9966}
.sub{margin-top:18px;font-size:30px;color:#a3a5ad;max-width:1150px;line-height:1.35}
.key{width:var(--s,168px);height:var(--s,168px);border-radius:calc(var(--s,168px)*.16);overflow:hidden;display:block;
  box-shadow:0 18px 40px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.06)}
.key img{width:100%;height:100%;display:block}
.cap{margin-top:18px;font-size:26px;font-weight:600;color:#d6d7dc;text-align:center}
.cap small{display:block;font-size:22px;font-weight:400;color:#9a9ca4;margin-top:4px}
.row{display:flex;align-items:flex-start;gap:40px}
.col{display:flex;flex-direction:column;align-items:center}
.arrow{font-size:64px;color:#5d6070;margin-top:46px}
.grid{display:grid;grid-template-columns:repeat(5,var(--s));gap:22px;padding:30px;border-radius:40px;
  background:linear-gradient(#1b1c21,#15161a);box-shadow:0 30px 80px rgba(0,0,0,.5),inset 0 0 0 2px rgba(255,255,255,.05)}
.brand{position:absolute;right:120px;bottom:56px;font-size:24px;color:#6f7280;font-weight:600}
`;
const key = (uri, size) => `<span class="key"${size ? ` style="--s:${size}px"` : ''}><img src="${uri}"></span>`;
const page = (body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="page">${body}</div><div class="brand">AgentsRoom Deck</div></body></html>`;
const item = (uri, cap, small) => `<div class="col">${key(uri)}<div class="cap">${cap}${small ? `<small>${small}</small>` : ''}</div></div>`;

// --- the property inspector, fed by a stub socket with invented data ----------
function inspectorDoc() {
  const css = fs.readFileSync(path.join(UI, 'inspector.css'), 'utf8');
  const js = fs.readFileSync(path.join(UI, 'inspector.js'), 'utf8');
  const stub = `
const SAMPLE = {
  settings: { projectId: 'p1', projectName: 'Web App', agentId: 'a1', agentName: 'Frontend', label: '', holdToDictate: true, dictateShortcut: 'Ctrl+Shift+D' },
  totals: { busy: 3, waiting_input: 2, idle: 1, other: 0 },
  projects: [{ id: 'p1', name: 'Web App' }, { id: 'p2', name: 'API' }, { id: 'p3', name: 'Website' }],
  agents: [{ id: 'a1', name: 'Frontend' }, { id: 'a2', name: 'Backend' }, { id: 'a3', name: 'Tests' }],
};
window.WebSocket = class {
  constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 0); }
  send(raw) {
    const m = JSON.parse(raw);
    if (m.event !== 'sendToPlugin') return;
    const p = m.payload, reply = (payload) => setTimeout(() => this.onmessage({ data: JSON.stringify({ event: 'sendToPropertyInspector', payload }) }), 0);
    if (p.type === 'getSettings') reply({ type: 'settings', settings: SAMPLE.settings });
    if (p.type === 'getStatus') reply({ type: 'status', ok: true, totals: SAMPLE.totals });
    if (p.type === 'getProjects') reply({ type: 'projects', ok: true, projects: SAMPLE.projects });
    if (p.type === 'getAgents') reply({ type: 'agents', ok: true, projectId: p.projectId, agents: SAMPLE.agents });
  }
};`;
  const boot = `connectElgatoStreamDeckSocket(1, 'pi', 'registerPropertyInspector', JSON.stringify({ application: { language: 'en' } }),
    JSON.stringify({ action: 'io.github.dominikest.agentsroom-deck.agent', payload: { settings: SAMPLE.settings } }));`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="banner" class="banner" hidden></div><form id="form" autocomplete="off"></form><script>${stub}<\/script><script>${js}<\/script><script>${boot}<\/script></body></html>`;
}

// --- the gallery ----------------------------------------------------------------
const PAGES = {
  '01-overview': page(`
    <div class="row" style="gap:90px;align-items:center;height:100%">
      <div style="flex:1">
        <h1>Your AI agents,<br><em>one key away</em></h1>
        <div class="sub">Dictate, approve, follow every agent's live status and send saved prompts to AgentsRoom, right from your Stream Deck.</div>
      </div>
      <div class="grid" style="--s:150px">
        ${[K.dictate, K.sendKey, K.yes, K.inbox, K.search, K.frontend, K.backend, K.tests, K.webapp, K.api, K.prompt, K.prompt2, K.screenshot, K.voice, K.esc].map((u) => key(u, 150)).join('')}
      </div>
    </div>`),
  '02-dictation': page(`
    <h1>Talk to your agents</h1>
    <div class="sub">Hold the key and speak: the transcript lands in the focused agent's draft. A tap then sends it, so nothing goes out by accident.</div>
    <div class="row" style="margin:auto 0;justify-content:center;gap:34px">
      ${item(K.dictate, 'Hold to talk')}
      <div class="arrow">→</div>
      ${item(K.recording, 'Speak', 'release when done')}
      <div class="arrow">→</div>
      ${item(K.send, 'Tap to send', 'hold again to add more')}
      <div style="width:2px;height:240px;background:#2a2c33;margin:0 30px"></div>
      ${item(K.countdown, 'Or auto-send', 'tap to cancel')}
      ${item(K.frontend, 'Agent key', 'hold to talk to it')}
    </div>`),
  '03-status': page(`
    <h1>See who needs you</h1>
    <div class="sub">One key per agent or project, with live colors from AgentsRoom. Agents on your other computers are included.</div>
    <div class="row" style="margin-top:auto;justify-content:space-between">
      ${item(K.frontend, 'Waiting')}
      ${item(K.backend, 'Working')}
      ${item(K.tests, 'Ready')}
      ${item(K.docs, 'Problem')}
      ${item(K.laptop, 'Other computer')}
      ${item(K.offline, 'Offline')}
    </div>
    <div class="row" style="margin-top:56px;justify-content:space-between">
      ${item(K.inbox, 'Waiting agents', 'press: jump to the oldest')}
      ${item(K.webapp, 'Project')}
      ${item(K.api, 'Project')}
      ${item(K.site, 'Project')}
      ${item(K.inboxIdle, 'All clear')}
      <div style="width:168px"></div>
    </div>`),
  '04-approve': page(`
    <h1>Answer permission prompts</h1>
    <div class="sub">One press jumps to the agent that has been waiting longest and answers its prompt. It only fires when an agent is really waiting.</div>
    <div class="row" style="margin:auto 0;justify-content:center;gap:70px">
      ${item(K.yes, 'Yes, once')}
      ${item(K.always, 'Yes, always')}
      ${item(K.no, 'No')}
      <div style="width:2px;height:240px;background:#2a2c33"></div>
      ${item(K.yesIdle, 'Nobody waiting', 'key stays dim')}
      ${item(K.inbox, 'Waiting agents')}
    </div>`),
  '05-settings': page(`
    <div class="row" style="gap:80px;align-items:center;height:100%">
      <div style="flex:1">
        <h1>Set up in seconds</h1>
        <div class="sub">Pick a project and an agent from your running AgentsRoom. Every shortcut can be changed if you remapped it in the app.</div>
        <div class="row" style="margin-top:56px;gap:36px">
          ${item(K.frontend, 'Agent key')}
          ${item(K.prompt, 'Saved prompt')}
          ${item(K.search, 'Any shortcut')}
        </div>
      </div>
      <div style="width:820px;height:560px;border-radius:24px;overflow:hidden;background:#2d2d2d;box-shadow:0 30px 80px rgba(0,0,0,.5),0 0 0 2px rgba(255,255,255,.06);position:relative">
        <div style="height:64px;display:flex;align-items:center;padding:0 28px;font-size:24px;font-weight:600;color:#d8d8d8;border-bottom:2px solid #3a3a3a">AgentsRoom Deck: Agent</div>
        <iframe src="inspector.html" style="position:absolute;left:0;top:76px;width:410px;height:262px;border:0;transform:scale(2);transform-origin:0 0"></iframe>
      </div>
    </div>`),
};

// --- render ---------------------------------------------------------------------
function findEdge() {
  const list = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:/Program Files', 'Microsoft/Edge/Application/msedge.exe'),
  ];
  const edge = list.find((p) => fs.existsSync(p));
  if (!edge) throw new Error('Microsoft Edge not found');
  return edge;
}

function main() {
  const edge = findEdge();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ardeck-gallery-'));
  fs.mkdirSync(OUT, { recursive: true });
  try {
    fs.writeFileSync(path.join(work, 'inspector.html'), inspectorDoc());
    for (const [name, html] of Object.entries(PAGES)) {
      const file = path.join(work, name + '.html');
      const png = path.join(work, name + '.png');
      fs.writeFileSync(file, html);
      spawnSync(
        edge,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          '--no-first-run',
          '--allow-file-access-from-files',
          '--force-device-scale-factor=1',
          '--virtual-time-budget=3000',
          `--user-data-dir=${path.join(work, 'profile')}`,
          `--window-size=${W},${H}`,
          `--screenshot=${png}`,
          'file:///' + file.replace(/\\/g, '/'),
        ],
        { stdio: 'ignore', timeout: 60000 },
      );
      if (!fs.existsSync(png)) throw new Error(`rendering ${name} failed`);
      const buf = fs.readFileSync(png);
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w !== W || h !== H) throw new Error(`${name}: rendered ${w} x ${h} instead of ${W} x ${H}`);
      fs.copyFileSync(png, path.join(OUT, name + '.png'));
      console.log(`${name}.png  ${w} x ${h}`);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

main();
