'use strict';

// End-to-end test of the plugin without a Stream Deck and without touching the
// keyboard: a fake Stream Deck (WebSocket server), a fake AgentsRoom Local
// status API, and the plugin in dry-run mode (it logs the keys it would press).
//   node tools/test-harness.js

const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');

require('./build'); // always test the bundle that ships
const PLUGIN = path.join(__dirname, '..', 'io.github.dominikest.agentsroom-deck.sdPlugin', 'bin', 'plugin.js');
const P = 'io.github.dominikest.agentsroom-deck.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Key texts the assertions look for, per Stream Deck language.
const L = {
  en: { waiting: 'WAITING', working: 'working', projectWaiting: '1 waiting', yes: 'Yes', apiOff: 'API off', send: 'Send', dictate: 'Dictate', notSent: 'Not sent' },
  de: { waiting: 'WARTET', working: 'arbeitet', projectWaiting: '1 wartet', yes: 'Ja', apiOff: 'API aus', send: 'Senden', dictate: 'Diktat', notSent: 'Nicht gesendet' },
};

// --- minimal WebSocket server (enough for one local client) ----------------
function wsServer() {
  const server = http.createServer();
  const state = { socket: null, messages: [], onMessage: null };
  server.on('upgrade', (req, socket) => {
    const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    state.socket = socket;
    let buf = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          off = 10;
        }
        const masked = (buf[1] & 0x80) !== 0;
        const total = off + (masked ? 4 : 0) + len;
        if (buf.length < total) return;
        let data = buf.subarray(off + (masked ? 4 : 0), total);
        if (masked) {
          const mask = buf.subarray(off, off + 4);
          data = Buffer.from(data.map((b, i) => b ^ mask[i % 4]));
        }
        buf = buf.subarray(total);
        if (op === 1) {
          const msg = JSON.parse(data.toString('utf8'));
          state.messages.push(msg);
          if (state.onMessage) state.onMessage(msg);
        }
      }
    });
  });
  state.send = (obj) => {
    const data = Buffer.from(JSON.stringify(obj));
    let header;
    if (data.length < 126) header = Buffer.from([0x81, data.length]);
    else {
      header = Buffer.alloc(4);
      header[0] = 0x81;
      header[1] = 126;
      header.writeUInt16BE(data.length, 2);
    }
    state.socket.write(Buffer.concat([header, data]));
  };
  state.close = () => {
    if (state.socket) state.socket.end(Buffer.from([0x88, 0x00]));
    server.close();
  };
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ state, port: server.address().port })));
}

// --- fake Local status API ---------------------------------------------------
function fakeApi(token) {
  const server = http.createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ apiVersion: 1, error: { code: 'unauthorized', message: 'no' } }));
    }
    if (req.headers.origin) {
      res.writeHead(403);
      return res.end();
    }
    const url = new URL(req.url, 'http://localhost');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (url.pathname === '/v1/projects') {
      return res.end(JSON.stringify({ apiVersion: 1, projects: [{ id: 'p1', name: 'Mein Projekt', path: 'C:/p1', agentStatusCounts: { busy: 2, waiting_input: 1 } }] }));
    }
    if (url.pathname === '/v1/agents' && url.searchParams.get('project') === 'p1') {
      return res.end(
        JSON.stringify({
          apiVersion: 1,
          agents: [
            { id: 'agent-1', name: 'Frontend #42', status: 'waiting_input', local: true, machine: null },
            { id: 'agent-2', name: 'Backend', status: 'busy', local: false, machine: 'Laptop' },
          ],
        }),
      );
    }
    res.end(JSON.stringify({ apiVersion: 1 }));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

function decodeImage(img) {
  if (!img || !img.startsWith('data:image/svg+xml;base64,')) return '';
  return Buffer.from(img.split(',')[1], 'base64').toString('utf8');
}

async function run({ apiOn, lang = 'en' }) {
  const l = L[lang];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ardeck-'));
  const home = path.join(tmp, 'home');
  fs.mkdirSync(path.join(home, '.agentsroom'), { recursive: true });
  let api = null;
  if (apiOn) {
    const token = crypto.randomBytes(8).toString('hex');
    api = await fakeApi(token);
    fs.writeFileSync(path.join(home, '.agentsroom', 'local-api.json'), JSON.stringify({ apiVersion: 1, url: `http://127.0.0.1:${api.port}`, port: api.port, token, pid: 1 }));
  }
  const { state: sd, port } = await wsServer();
  const logDir = path.join(tmp, 'logs');
  const child = spawn(process.execPath, [PLUGIN, '-port', String(port), '-pluginUUID', 'io.github.dominikest.agentsroom-deck', '-registerEvent', 'registerPlugin', '-info', JSON.stringify({ application: { language: lang } })], {
    env: { ...process.env, USERPROFILE: home, HOME: home, AGENTSROOM_DECK_DRYRUN: '1', AGENTSROOM_DECK_LOG_DIR: logDir },
    stdio: 'inherit',
  });

  while (!sd.messages.find((m) => m.event === 'registerPlugin')) await sleep(20);
  assert.equal(sd.messages[0].uuid, 'io.github.dominikest.agentsroom-deck');

  const appear = (action, context, settings = {}) =>
    sd.send({ action: P + action, event: 'willAppear', context, device: 'd', payload: { settings, coordinates: { column: 0, row: 0 }, controller: 'Keypad', isInMultiAction: false } });
  const key = (action, context, ev, settings = {}) => sd.send({ action: P + action, event: ev, context, device: 'd', payload: { settings, coordinates: { column: 0, row: 0 } } });
  const toPlugin = (action, context, payload) => sd.send({ action: P + action, event: 'sendToPlugin', context, payload });
  const lastImage = (ctx) => decodeImage([...sd.messages].reverse().find((m) => m.event === 'setImage' && m.context === ctx)?.payload.image);
  const eventsFor = (ctx, ev) => sd.messages.filter((m) => m.context === ctx && m.event === ev);
  const dry = () => (fs.existsSync(path.join(logDir, 'plugin.log')) ? fs.readFileSync(path.join(logDir, 'plugin.log'), 'utf8') : '').split('\n').filter((l) => l.includes('[dry-run]')).map((l) => l.replace(/^.*\[dry-run\] /, ''));

  appear('inbox', 'c-inbox');
  appear('approve', 'c-approve');
  appear('agent', 'c-agent', { projectId: 'p1', agentId: 'agent-1', agentName: 'Frontend #42' });
  appear('agent', 'c-agent2', { projectId: 'p1', agentId: 'agent-2', agentName: 'Backend', holdToDictate: false });
  appear('project', 'c-project', { projectId: 'p1', projectName: 'Mein Projekt' });
  appear('dictate', 'c-dictate');
  appear('screenshot', 'c-shot');
  appear('hotkey', 'c-hotkey');
  appear('prompt', 'c-prompt', { text: 'Hallo Agent', label: 'Hallo' });
  appear('voice', 'c-voice');
  appear('send', 'c-send');
  await sleep(1200);

  const results = {};
  // Defaults were written back for keys that had none.
  assert.ok(eventsFor('c-dictate', 'setSettings').length === 1, 'dictate defaults saved');
  assert.equal(eventsFor('c-dictate', 'setSettings')[0].payload.startShortcut, 'Ctrl+Shift+D');

  if (apiOn) {
    assert.match(lastImage('c-inbox'), />1</, 'inbox shows 1 waiting');
    assert.match(lastImage('c-inbox'), /rgb\(214,52,52\)/, 'inbox is red');
    assert.match(lastImage('c-agent'), new RegExp(l.waiting), 'agent shows waiting');
    assert.match(lastImage('c-agent'), />#42<\/text>/, 'agent name with "#" survives (base64 URI)');
    assert.match(lastImage('c-agent2'), new RegExp(l.working + ' ↗'), 'remote agent marked');
    assert.match(lastImage('c-project'), new RegExp(l.projectWaiting), 'project waiting');
    assert.ok(lastImage('c-approve').includes('>' + l.yes + ' (1)<'), 'approve shows count');
  } else {
    assert.match(lastImage('c-inbox'), new RegExp(l.apiOff), 'inbox shows api off');
    assert.match(lastImage('c-agent'), new RegExp(l.apiOff), 'agent shows api off');
  }

  // Approve.
  key('approve', 'c-approve', 'keyDown');
  await sleep(1200);
  if (apiOn) {
    assert.equal(eventsFor('c-approve', 'showOk').length, 1, 'approve ok');
    results.approve = dry().slice(-3);
    assert.deepEqual(results.approve, ['focus AgentsRoom', 'tap 17,16,73', 'tap 49']);
  } else {
    assert.equal(eventsFor('c-approve', 'showAlert').length, 1, 'approve refused without api');
    assert.equal(dry().length, 0, 'no key pressed without api');
  }

  // Dictate push-to-talk: quick tap still holds >= 800 ms.
  let mark = dry().length;
  const t0 = Date.now();
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(100);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(1100);
  results.dictate = dry().slice(mark);
  assert.deepEqual(results.dictate, ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17']);
  const upLine = fs.readFileSync(path.join(logDir, 'plugin.log'), 'utf8').split('\n').filter((l) => l.includes('[dry-run] up 68'));
  const downLine = fs.readFileSync(path.join(logDir, 'plugin.log'), 'utf8').split('\n').filter((l) => l.includes('[dry-run] down 17,16,68'));
  const held = Date.parse(upLine.pop().slice(0, 24)) - Date.parse(downLine.pop().slice(0, 24));
  assert.ok(held >= 790, `held ${held} ms`);
  results.dictateHeldMs = held;
  assert.ok(Date.now() - t0 < 3000);
  assert.doesNotMatch(lastImage('c-dictate'), new RegExp('>' + l.send + '<'), 'accidental tap does not arm sending');

  // Real take (1.2 s) arms "Senden"; a short tap then sends Enter.
  mark = dry().length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(1200);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(200);
  assert.match(lastImage('c-dictate'), new RegExp('>' + l.send + '<'), 'armed after a real take');
  const okBefore = eventsFor('c-dictate', 'showOk').length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(60);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(300);
  results.dictateSend = dry().slice(mark);
  assert.deepEqual(results.dictateSend, ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17', 'focus AgentsRoom', 'tap 13']);
  assert.equal(eventsFor('c-dictate', 'showOk').length, okBefore + 1, 'send confirmed');
  assert.doesNotMatch(lastImage('c-dictate'), new RegExp('>' + l.send + '<'), 'disarmed after sending');

  // Armed key held again = dictate more, no Enter.
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(1200);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(200);
  mark = dry().length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(1300);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(200);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17'], 'hold on armed key dictates more');
  assert.match(lastImage('c-dictate'), new RegExp('>' + l.send + '<'), 're-armed after the second take');

  // Auto mode: Enter after the delay, without touching the key.
  sd.send({ action: P + 'dictate', event: 'didReceiveSettings', context: 'c-dictate', device: 'd', payload: { settings: { sendMode: 'auto', autoSendDelay: '1' } } });
  await sleep(100);
  mark = dry().length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(1200);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(250);
  assert.match(lastImage('c-dictate'), new RegExp('>' + l.send + '</text>.*>in 1 s<'), 'countdown shown');
  fs.mkdirSync(path.join(__dirname, '..', 'test-output'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'test-output', 'dictate-countdown.svg'), lastImage('c-dictate'));
  await sleep(1100);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17', 'focus AgentsRoom', 'tap 13'], 'auto send');

  // Auto mode: a tap during the countdown cancels.
  mark = dry().length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(1200);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(200);
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(60);
  key('dictate', 'c-dictate', 'keyUp');
  await sleep(1300);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17'], 'auto send cancelled');
  assert.match(lastImage('c-dictate'), new RegExp(l.notSent + '|' + l.dictate), 'cancel feedback');
  sd.send({ action: P + 'dictate', event: 'didReceiveSettings', context: 'c-dictate', device: 'd', payload: { settings: {} } });
  await sleep(100);

  // Separate "Senden" key.
  mark = dry().length;
  key('send', 'c-send', 'keyDown');
  await sleep(200);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'tap 13']);
  assert.equal(eventsFor('c-send', 'showOk').length, 1);

  // Screenshot: global shortcut, no focus.
  mark = dry().length;
  key('screenshot', 'c-shot', 'keyDown');
  await sleep(200);
  assert.deepEqual(dry().slice(mark), ['tap 17,18,16,80']);

  // Hotkey default (palette).
  mark = dry().length;
  key('hotkey', 'c-hotkey', 'keyDown');
  await sleep(200);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'tap 17,75']);

  // Prompt typed into the focused agent.
  mark = dry().length;
  key('prompt', 'c-prompt', 'keyDown');
  await sleep(400);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'type ' + Buffer.from('Hallo Agent').toString('base64'), 'tap 13']);

  // Agent key, short press: open + focus, no dictation.
  mark = dry().length;
  key('agent', 'c-agent2', 'keyDown');
  await sleep(50);
  key('agent', 'c-agent2', 'keyUp');
  await sleep(900);
  assert.deepEqual(dry().slice(mark), ['open agentsroom://agent/agent-2', 'focus AgentsRoom']);

  // Agent key, long press: open, focus, then push-to-talk.
  mark = dry().length;
  key('agent', 'c-agent', 'keyDown');
  await sleep(1300);
  key('agent', 'c-agent', 'keyUp');
  await sleep(300);
  results.agentHold = dry().slice(mark);
  assert.deepEqual(results.agentHold, ['open agentsroom://agent/agent-1', 'focus AgentsRoom', 'down 17,16,68', 'up 68,16,17']);

  // Inspector: agent list.
  toPlugin('agent', 'c-agent', { type: 'getAgents', projectId: 'p1' });
  toPlugin('dictate', 'c-dictate', { type: 'getSettings' });
  await sleep(400);
  const toPi = sd.messages.filter((m) => m.event === 'sendToPropertyInspector');
  const agentsMsg = toPi.find((m) => m.payload.type === 'agents');
  if (apiOn) assert.equal(agentsMsg.payload.agents.length, 2);
  else assert.equal(agentsMsg.payload.ok, false);
  assert.equal(toPi.find((m) => m.payload.type === 'settings').payload.settings.mode, 'hold');

  // Bad chord => alert, no key.
  mark = dry().length;
  sd.send({ action: P + 'hotkey', event: 'didReceiveSettings', context: 'c-hotkey', device: 'd', payload: { settings: { preset: 'custom', shortcut: 'Ctrl+Hyper+X' } } });
  await sleep(100);
  key('hotkey', 'c-hotkey', 'keyDown');
  await sleep(300);
  assert.equal(eventsFor('c-hotkey', 'showAlert').length, 1, 'bad chord alerts');
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom']);

  // Disappear while holding releases the keys.
  mark = dry().length;
  key('dictate', 'c-dictate', 'keyDown');
  await sleep(100);
  sd.send({ action: P + 'dictate', event: 'willDisappear', context: 'c-dictate', device: 'd', payload: { settings: {} } });
  await sleep(300);
  assert.deepEqual(dry().slice(mark), ['focus AgentsRoom', 'down 17,16,68', 'up 68,16,17']);

  // Save a few rendered keys for a visual check.
  const out = path.join(__dirname, '..', 'test-output', (apiOn ? 'api-on' : 'api-off') + (lang === 'en' ? '' : '-' + lang));
  fs.mkdirSync(out, { recursive: true });
  for (const ctx of ['c-inbox', 'c-approve', 'c-agent', 'c-agent2', 'c-project', 'c-shot', 'c-prompt', 'c-voice']) {
    fs.writeFileSync(path.join(out, ctx + '.svg'), lastImage(ctx));
  }

  sd.close();
  await new Promise((r) => child.on('exit', r));
  if (api) api.server.close();
  return results;
}

(async () => {
  const on = await run({ apiOn: true });
  console.log('API on: OK', JSON.stringify(on));
  const off = await run({ apiOn: false });
  console.log('API off: OK', JSON.stringify(off));
  const de = await run({ apiOn: true, lang: 'de' });
  console.log('API on, German: OK', JSON.stringify(de));
  console.log('ALL TESTS PASSED');
})().catch((e) => {
  console.error('TEST FAILED:', e);
  process.exit(1);
});
