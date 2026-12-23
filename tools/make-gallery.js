'use strict';

// Renders the Elgato Marketplace gallery images (1920 x 960 PNG) into
// marketplace/gallery/. Every key on them is drawn by the plugin's own renderer
// (src/lib/render.js) in English, and the settings image is the real property
// inspector (ui/inspector.*), fed with invented sample data. The AgentsRoom
// window next to the Stream Deck is a simplified illustration with invented data.
// Uses headless Microsoft Edge (installed with Windows).
//   node tools/make-gallery.js

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const i18n = require('../src/lib/i18n');
const { actionKey, counterKey, statusKey, agentStatusStyle, C, ICONS } = require('../src/lib/render');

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
  sendKey: actionKey({ iconName: 'enter', label: t('send') }),
  yes: actionKey({ iconName: 'check', label: `${t('yes')} (1)`, bg: C.greenDark, iconColor: C.fg, border: C.green }),
  yes2: actionKey({ iconName: 'check', label: `${t('yes')} (2)`, bg: C.greenDark, iconColor: C.fg, border: C.green }),
  always: actionKey({ iconName: 'checkAll', label: `${t('always')} (1)`, bg: C.greenDark, iconColor: C.fg, border: C.green }),
  no: actionKey({ iconName: 'cross', label: `${t('no')} (1)`, bg: C.redDark, iconColor: C.fg, border: C.red }),
  yesIdle: actionKey({ iconName: 'check', label: t('yes'), iconColor: C.dim, fg: C.dim }),
  inbox: counterKey({ count: '2', caption: t('waiting'), secondary: t('nWorking', { n: 3 }), bg: C.red }),
  inbox1: counterKey({ count: '1', caption: t('waiting'), secondary: t('nWorking', { n: 2 }), bg: C.red }),
  frontend: agent('Frontend', 'waiting_input'),
  frontendBusy: agent('Frontend', 'busy'),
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
  background:radial-gradient(1100px 700px at 82% 18%,rgba(255,153,102,.15),transparent 60%),
             radial-gradient(900px 600px at 8% 100%,rgba(48,118,214,.13),transparent 60%),#121317}
.page{position:absolute;inset:0;padding:80px 120px;display:flex;flex-direction:column}
h1{margin:0;font-size:66px;font-weight:700;letter-spacing:-1px;line-height:1.05}
h1 em{font-style:normal;color:#ff9966}
.sub{margin-top:16px;font-size:30px;color:#a3a5ad;max-width:1200px;line-height:1.35}
.row{display:flex;align-items:center}
.col{display:flex;flex-direction:column;align-items:center}
.brand{position:absolute;right:120px;bottom:44px;font-size:24px;color:#6f7280;font-weight:600}

/* a 15-key Stream Deck, front view */
.deck{position:relative;padding:calc(var(--s)*.3);border-radius:calc(var(--s)*.3);
  background:linear-gradient(170deg,#26272c 0%,#141417 38%,#0b0b0d 100%);
  box-shadow:inset 0 2px 0 rgba(255,255,255,.07),inset 0 -4px 0 rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.05),
             0 60px 90px -20px rgba(0,0,0,.75),0 20px 40px rgba(0,0,0,.45)}
.deck.tilt{transform:perspective(2400px) rotateX(14deg) rotateY(-14deg)}
.face{display:grid;grid-template-columns:repeat(var(--cols,5),var(--s));gap:var(--g)}
.lcd{position:relative;width:var(--s);height:var(--s);border-radius:calc(var(--s)*.15);overflow:hidden;background:#000;
  box-shadow:0 0 0 calc(var(--s)*.025) #040405,0 calc(var(--s)*.04) calc(var(--s)*.06) rgba(0,0,0,.7)}
.lcd img{width:100%;height:100%;display:block}
.lcd::after{content:'';position:absolute;inset:0;border-radius:inherit;
  background:linear-gradient(155deg,rgba(255,255,255,.10),transparent 38%);pointer-events:none}
.lcd.press{transform:scale(.93);box-shadow:0 0 0 calc(var(--s)*.025) #040405,0 0 0 calc(var(--s)*.07) rgba(255,153,102,.55),0 0 calc(var(--s)*.35) rgba(255,153,102,.45)}

/* simplified AgentsRoom desktop window (illustration, invented data) */
.win{width:var(--w,860px);border-radius:14px;overflow:hidden;background:#17181c;
  box-shadow:0 40px 90px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.08)}
.bar{height:46px;display:flex;align-items:center;padding:0 18px;background:#1f2025;color:#b9bbc3;font-size:19px;font-weight:600;
  border-bottom:1px solid #2a2b31}
.bar b{margin-left:auto;font-weight:400;letter-spacing:22px;color:#7d808a;font-size:18px}
.wb{display:flex;height:var(--h,470px)}
.side{width:270px;background:#1a1b20;border-right:1px solid #26272c;padding:18px 14px}
.side .head{font-size:15px;letter-spacing:1.5px;text-transform:uppercase;color:#6f7280;margin:4px 8px 12px}
.ag{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:9px;font-size:21px;color:#d4d5db}
.ag.sel{background:#262830}
.ag i{width:12px;height:12px;border-radius:50%;flex:none}
.ag span{margin-left:auto;font-size:16px;color:#8b8e98}
.main{flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:14px;min-width:0}
.ln{height:14px;border-radius:7px;background:#2a2c33;margin-bottom:12px}
.msg{font-size:20px;color:#c9cad1;line-height:1.4}
.who{font-size:16px;color:#7d808a;margin-bottom:4px}
.comp{margin-top:auto;border:2px solid #3a3c45;border-radius:12px;padding:16px 18px;font-size:22px;color:#ececf0;display:flex;align-items:center;gap:14px}
.comp.on{border-color:#ff9966;box-shadow:0 0 0 4px rgba(255,153,102,.15)}
.comp small{margin-left:auto;font-size:16px;color:#8b8e98;white-space:nowrap}
.perm{border:2px solid ${C.red};background:rgba(214,52,52,.08);border-radius:12px;padding:18px 20px}
.perm .tt{font-size:21px;font-weight:600;color:#ff8a8a;margin-bottom:8px}
.perm code{display:block;font-family:Consolas,monospace;font-size:21px;color:#ececf0;background:#101114;border-radius:8px;padding:10px 14px;margin:8px 0 14px}
.opt{display:flex;gap:12px}
.opt span{padding:9px 16px;border-radius:8px;background:#24262d;font-size:19px;color:#c9cad1}
.opt span.hi{background:${C.greenDark};color:#fff;box-shadow:0 0 0 2px ${C.green}}
.link{font-size:60px;color:#5d6070;margin:0 34px}

/* action catalogue */
.cat{display:grid;grid-template-columns:repeat(5,1fr);gap:46px 30px;margin-top:auto;margin-bottom:auto}
.cat .key{width:132px;height:132px;border-radius:20px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.06)}
.cat .key img{width:100%;height:100%;display:block}
.cat .nm{margin-top:16px;font-size:25px;font-weight:600;color:#e2e3e8;text-align:center}
.cat .ds{margin-top:4px;font-size:20px;color:#9a9ca4;text-align:center;line-height:1.3;max-width:300px}

/* setup steps */
.steps{display:flex;flex-direction:column;gap:30px;margin-top:50px}
.step{display:flex;gap:22px;align-items:flex-start;font-size:27px;color:#d6d7dc;line-height:1.3}
.step b{flex:none;width:48px;height:48px;border-radius:50%;background:#ff9966;color:#121317;display:flex;align-items:center;justify-content:center;font-size:25px}
.step small{display:block;font-size:21px;color:#8b8e98;margin-top:4px}
.req{margin-top:56px;display:flex;gap:14px;flex-wrap:wrap}
.req span{padding:10px 18px;border-radius:30px;background:#1f2026;border:1px solid #30323a;font-size:20px;color:#b9bbc3}
`;

const lcd = (k, i, opts) => `<span class="lcd${opts.press === i ? ' press' : ''}"><img src="${k}"></span>`;
// keys: 15 data URIs for a 5 x 3 Stream Deck. opts: { s, g, tilt, press: index of the pressed key }
const deck = (keys, opts = {}) => {
  const s = opts.s || 112;
  const g = opts.g || Math.round(s * 0.16);
  return `<div class="deck${opts.tilt ? ' tilt' : ''}" style="--s:${s}px;--g:${g}px"><div class="face">${keys.map((k, i) => lcd(k, i, opts)).join('')}</div></div>`;
};

const DOT = { waiting: C.red, working: C.blue, ready: C.green, problem: C.amber, offline: C.grey };
const sidebar = (rows, sel) =>
  `<div class="side"><div class="head">Web App</div>${rows
    .map(([name, st], i) => `<div class="ag${i === sel ? ' sel' : ''}"><i style="background:${DOT[st]}"></i>${name}<span>${st}</span></div>`)
    .join('')}</div>`;
const win = (side, main, { w = 860, h = 470 } = {}) =>
  `<div class="win" style="--w:${w}px;--h:${h}px"><div class="bar">AgentsRoom<b>–▢✕</b></div><div class="wb">${side}<div class="main">${main}</div></div></div>`;
const history = (n = 3) =>
  Array.from({ length: n }, (_, i) => `<div class="ln" style="width:${[86, 64, 92, 58, 76][i % 5]}%"></div>`).join('');

const page = (body) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="page">${body}</div><div class="brand">AgentsRoom Deck</div></body></html>`;
const header = (title, sub) => `<h1>${title}</h1><div class="sub">${sub}</div>`;
const scene = (left, right, arrow = true) =>
  `<div class="row" style="margin:auto 0;justify-content:center">${left}${arrow ? '<div class="link">→</div>' : '<div style="width:120px"></div>'}${right}</div>`;

// the layout used on the device in most images
const LAYOUT = [K.dictate, K.sendKey, K.yes2, K.inbox, K.search, K.frontend, K.backend, K.tests, K.webapp, K.api, K.prompt, K.prompt2, K.screenshot, K.voice, K.esc];
const withKeys = (changes) => LAYOUT.map((k, i) => (i in changes ? changes[i] : k));
const AGENTS = [['Frontend', 'waiting'], ['Backend', 'working'], ['Tests', 'ready'], ['Docs', 'problem']];

const ICON = (name) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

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
  // also the thumbnail
  '01-overview': page(`
    <div class="row" style="gap:60px;height:100%">
      <div style="flex:1">
        <h1>Your AI coding agents,<br><em>one key away</em></h1>
        <div class="sub" style="max-width:640px">Dictate, approve and follow every AgentsRoom agent right from your Stream Deck.</div>
      </div>
      ${deck(LAYOUT, { s: 140, tilt: true })}
    </div>`),

  '02-dictation': page(`
    ${header('Talk to your agents', 'Hold the key and speak. Your words land in the agent\'s draft, a tap sends them.')}
    ${scene(
      deck(withKeys({ 0: K.recording }), { s: 104, press: 0 }),
      win(
        sidebar(AGENTS, 0),
        `<div><div class="who">Frontend</div>${history(3)}</div>
         <div style="margin-top:10px">${history(2)}</div>
         <div class="comp on">${ICON('micOn')}Add a loading spinner to the login button<small>Recording…</small></div>`,
      ),
    )}`),

  '03-status': page(`
    ${header('See who needs you', 'Agent and project keys take their color live from AgentsRoom. One press opens the agent.')}
    ${scene(
      deck(
        [K.frontend, K.backend, K.tests, K.docs, K.laptop, K.webapp, K.api, K.site, K.offline, K.inbox, K.dictate, K.sendKey, K.yes2, K.prompt, K.search],
        { s: 104 },
      ),
      `<div class="col" style="gap:26px;align-items:flex-start">
        ${[['waiting', 'Waiting for you'], ['working', 'Working'], ['ready', 'Ready'], ['problem', 'Problem or limit'], ['offline', 'Offline']]
          .map(([k, l]) => `<div class="row" style="gap:18px;font-size:30px;color:#d6d7dc"><i style="width:26px;height:26px;border-radius:50%;background:${DOT[k]}"></i>${l}</div>`)
          .join('')}
        <div style="font-size:23px;color:#8b8e98;margin-top:10px;max-width:600px;line-height:1.35">Agents on your other computers show up too (↗).</div>
      </div>`,
      false,
    )}`),

  '04-approve': page(`
    ${header('Approve with one press', 'The key jumps to the agent that has waited longest and answers its permission prompt.')}
    ${scene(
      deck(withKeys({ 2: K.yes, 3: K.inbox1 }), { s: 104, press: 2 }),
      win(
        sidebar(AGENTS, 0),
        `<div><div class="who">Frontend</div>${history(3)}</div>
         <div class="perm" style="margin-top:auto"><div class="tt">Permission needed</div>
           <div class="msg">Frontend wants to run a command:</div><code>npm run test</code>
           <div class="opt"><span class="hi">1&nbsp; Yes</span><span>2&nbsp; Yes, always</span><span>3&nbsp; No</span></div></div>`,
      ),
    )}`),

  '05-actions': page(`
    ${header('10 actions included', 'Place any of them on a key, in a folder or on several profiles.')}
    <div class="cat">
      ${[
        [K.dictate, 'Dictate', 'Push-to-talk into the focused agent'],
        [K.sendKey, 'Send', 'Sends the agent\'s draft'],
        [K.yes2, 'Answer Permission', 'Yes, Always or No'],
        [K.inbox, 'Waiting Agents', 'Live counter, jump to the oldest'],
        [K.frontend, 'Agent', 'Live status, open or dictate'],
        [K.webapp, 'Project', 'Live status, switch to it'],
        [K.prompt, 'Send Prompt', 'Saved text or webhook trigger'],
        [K.screenshot, 'Screenshot to Agent', 'Region capture into the agent'],
        [K.voice, 'Voice Mode Talk', 'Push-to-talk for Voice Mode'],
        [K.search, 'AgentsRoom Shortcut', 'Search, Open Space or your own'],
      ]
        .map(([k, n, d]) => `<div class="col"><span class="key"><img src="${k}"></span><div class="nm">${n}</div><div class="ds">${d}</div></div>`)
        .join('')}
    </div>`),

  '06-setup': page(`
    <div class="row" style="gap:80px;height:100%">
      <div style="flex:1">
        <h1>Set up in a minute</h1>
        <div class="steps">
          <div class="step"><b>1</b><div>Install the AgentsRoom desktop app<small>Turn on Settings › Dev tools › Local status API</small></div></div>
          <div class="step"><b>2</b><div>Drag an AgentsRoom Deck action onto a key</div></div>
          <div class="step"><b>3</b><div>Pick your project and agent<small>Shortcuts can be changed if you remapped them</small></div></div>
        </div>
        <div class="req"><span>Windows 10 / 11</span><span>Stream Deck 7.1+</span><span>English &amp; German</span></div>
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
  // drop images of an earlier layout, so the folder holds exactly this gallery
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png') && !(f.slice(0, -4) in PAGES)) fs.rmSync(path.join(OUT, f));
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
