'use strict';

// Chord parsing: "Ctrl+Shift+D", "CommandOrControl+Alt+Shift+P", "Esc", "1"
// -> Windows virtual-key codes, modifiers first. Electron accelerator names are
// accepted so values can be copied straight from AgentsRoom's settings.

const MODIFIERS = {
  ctrl: 0x11,
  control: 0x11,
  strg: 0x11,
  commandorcontrol: 0x11,
  cmdorctrl: 0x11,
  mod: 0x11,
  shift: 0x10,
  umschalt: 0x10,
  alt: 0x12,
  option: 0x12,
  win: 0x5b,
  super: 0x5b,
  meta: 0x5b,
};

const NAMED = {
  enter: 0x0d,
  return: 0x0d,
  esc: 0x1b,
  escape: 0x1b,
  space: 0x20,
  leertaste: 0x20,
  tab: 0x09,
  backspace: 0x08,
  delete: 0x2e,
  del: 0x2e,
  entf: 0x2e,
  insert: 0x2d,
  einfg: 0x2d,
  home: 0x24,
  pos1: 0x24,
  end: 0x23,
  ende: 0x23,
  pageup: 0x21,
  pagedown: 0x22,
  up: 0x26,
  down: 0x28,
  left: 0x25,
  right: 0x27,
  plus: 0xbb,
  minus: 0xbd,
  comma: 0xbc,
  period: 0xbe,
};

function chordError(message) {
  const e = new Error(message);
  e.code = 'bad_chord';
  return e;
}

function parseChord(input) {
  if (typeof input !== 'string') throw chordError('Shortcut missing');
  const raw = input.trim();
  if (!raw) throw chordError('Shortcut missing');
  // "+" alone (or at the end, "Ctrl++") is the plus key.
  const parts = raw === '+' ? ['plus'] : raw.replace(/\+\+$/, '+plus').split('+').map((p) => p.trim()).filter(Boolean);
  const mods = [];
  let key = null;
  for (const part of parts) {
    const p = part.toLowerCase();
    if (MODIFIERS[p] !== undefined) {
      const vk = MODIFIERS[p];
      if (!mods.includes(vk)) mods.push(vk);
      continue;
    }
    if (key !== null) throw chordError(`More than one main key in "${raw}"`);
    if (NAMED[p] !== undefined) key = NAMED[p];
    else if (/^[a-z]$/.test(p)) key = p.toUpperCase().charCodeAt(0);
    else if (/^[0-9]$/.test(p)) key = p.charCodeAt(0);
    else if (/^f([1-9]|1[0-9]|2[0-4])$/.test(p)) key = 0x6f + Number(p.slice(1));
    else if (/^num([0-9])$/.test(p)) key = 0x60 + Number(p.slice(3));
    else throw chordError(`Unknown key "${part}"`);
  }
  if (key === null) {
    // A chord made only of modifiers ("Ctrl") is allowed: the last one is the key.
    if (mods.length === 0) throw chordError(`No key in "${raw}"`);
    key = mods.pop();
  }
  return [...mods, key];
}

function isValidChord(input) {
  try {
    parseChord(input);
    return true;
  } catch {
    return false;
  }
}

module.exports = { parseChord, isValidChord };
