'use strict';

// Small file logger, rotated at 1 MB. It writes to the user's data folder
// (%LOCALAPPDATA%\AgentsRoomDeck\logs), never into the plugin folder: files
// of a Marketplace (DRM) build are immutable.
// Never logs secrets: callers pass already-redacted values.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const LOG_DIR =
  process.env.AGENTSROOM_DECK_LOG_DIR ||
  path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'AgentsRoomDeck', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'plugin.log');
const MAX_BYTES = 1024 * 1024;

let sink = null; // optional (message) => void, wired to Stream Deck's logMessage

function write(level, args) {
  const text = args
    .map((a) => (a instanceof Error ? `${a.message}\n${a.stack}` : typeof a === 'string' ? a : JSON.stringify(a)))
    .join(' ');
  const line = `${new Date().toISOString()} [${level}] ${text}\n`;
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    try {
      if (fs.statSync(LOG_FILE).size > MAX_BYTES) fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
    } catch {
      /* no file yet */
    }
    fs.appendFileSync(LOG_FILE, line);
  } catch {
    /* logging must never crash the plugin */
  }
  if (sink && level !== 'debug') {
    try {
      sink(`[${level}] ${text}`);
    } catch {
      /* ignore */
    }
  }
}

module.exports = {
  setSink(fn) {
    sink = fn;
  },
  debug: (...a) => write('debug', a),
  info: (...a) => write('info', a),
  warn: (...a) => write('warn', a),
  error: (...a) => write('error', a),
};
