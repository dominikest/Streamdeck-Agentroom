'use strict';

// Unit tests of chord parsing.  node tools/test-keys.js
const assert = require('node:assert/strict');
const { parseChord, isValidChord } = require('../io.github.dominikest.agentsroom-deck.sdPlugin/bin/lib/keys');

assert.deepEqual(parseChord('Ctrl+Shift+D'), [0x11, 0x10, 0x44]);
assert.deepEqual(parseChord('CommandOrControl+Alt+Shift+P'), [0x11, 0x12, 0x10, 0x50]);
assert.deepEqual(parseChord('Alt+Shift+V'), [0x12, 0x10, 0x56]);
assert.deepEqual(parseChord('esc'), [0x1b]);
assert.deepEqual(parseChord('1'), [0x31]);
assert.deepEqual(parseChord('F8'), [0x77]);
assert.deepEqual(parseChord('Strg+Umschalt+I'), [0x11, 0x10, 0x49]);
assert.deepEqual(parseChord('Ctrl++'), [0x11, 0xbb]);
assert.deepEqual(parseChord(' ctrl + k '), [0x11, 0x4b]);
assert.deepEqual(parseChord('Ctrl'), [0x11]);
for (const bad of ['', 'Ctrl+Hyper', 'Ctrl+A+B', 'F25', null]) assert.equal(isValidChord(bad), false, String(bad));
console.log('keys: all tests passed');
