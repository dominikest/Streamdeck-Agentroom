'use strict';

// Generates the static images of the manifest from the same icon set the
// plugin draws at runtime (bin/lib/render.js), so both always match.
//   node tools/make-icons.js

const fs = require('node:fs');
const path = require('node:path');
const { ICONS, actionKey } = require('../io.github.dominikest.agentsroom-deck.sdPlugin/bin/lib/render');

const ROOT = path.join(__dirname, '..', 'io.github.dominikest.agentsroom-deck.sdPlugin', 'imgs');

const ACTIONS = {
  dictate: { icon: 'mic', label: 'Diktat' },
  send: { icon: 'enter', label: 'Senden' },
  approve: { icon: 'check', label: 'Ja' },
  inbox: { icon: 'bell', label: 'Inbox' },
  agent: { icon: 'agent', label: 'Agent' },
  project: { icon: 'folder', label: 'Projekt' },
  prompt: { icon: 'send', label: 'Prompt' },
  screenshot: { icon: 'capture', label: 'Screenshot' },
  voice: { icon: 'wave', label: 'Voice' },
  hotkey: { icon: 'keyboard', label: 'Kürzel' },
};

// Action-list icon: white strokes on transparent, as Stream Deck asks for.
function listIcon(name, size) {
  const body = ICONS[name].replace(/currentColor/g, 'white');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`;
}

function decode(dataUri) {
  return Buffer.from(dataUri.split(',')[1], 'base64').toString('utf8') + '\n';
}

fs.mkdirSync(path.join(ROOT, 'actions'), { recursive: true });
for (const [id, def] of Object.entries(ACTIONS)) {
  const dir = path.join(ROOT, 'actions', id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'icon.svg'), listIcon(def.icon, 20));
  fs.writeFileSync(path.join(dir, 'key.svg'), decode(actionKey({ iconName: def.icon, label: def.label })));
}
fs.writeFileSync(path.join(ROOT, 'category.svg'), listIcon('agent', 28));
console.log('icons written to', ROOT);
