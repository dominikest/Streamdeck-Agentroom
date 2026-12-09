'use strict';

// Texts drawn on the keys, in the Stream Deck language (English by default,
// German when Stream Deck runs in German). Stream Deck passes its language in
// the -info launch argument and restarts plugins when it changes.

const STRINGS = {
  en: {
    // agent status band
    'status.idle': 'ready',
    'status.busy': 'working',
    'status.starting': 'starting',
    'status.waiting_input': 'WAITING',
    'status.blocked': 'blocked',
    'status.rate_limited': 'limit',
    'status.degraded': 'degraded',
    'status.failed': 'error',
    'status.offline': 'offline',
    // shared
    apiOff: 'API off',
    appClosed: 'App closed?',
    appNotOpen: 'App not open',
    focusRefused: 'Focus refused',
    checkShortcut: 'Check shortcut',
    error: 'Error',
    connecting: 'connecting',
    // agent / project
    pickAgent: 'Pick agent',
    agent: 'Agent',
    notFound: 'not found',
    pickProject: 'Pick project',
    project: 'Project',
    notOpen: 'not open',
    nWaiting: '{n} waiting',
    nWorking: '{n} working',
    quiet: 'quiet',
    // inbox
    inbox: 'Inbox',
    waiting: 'waiting',
    // approve
    yes: 'Yes',
    always: 'Always',
    no: 'No',
    confirm: 'Confirm',
    answer: 'Answer',
    noneWaiting: 'None waiting',
    // dictate / send
    dictate: 'Dictate',
    recording: 'Recording',
    stop: 'Stop',
    send: 'Send',
    sendIn: 'Send\nin {n} s',
    notSent: 'Not sent',
    // prompt
    prompt: 'Prompt',
    noText: 'No text',
    agentWaiting: 'Agent waiting',
    // shortcuts
    shortcut: 'Shortcut',
    shortcutMissing: 'Shortcut?',
    screenshot: 'Screenshot',
    voice: 'Voice',
    'preset.palette': 'Search',
    'preset.openspace': 'Open Space',
    'preset.sidebar': 'Sidebar',
    'preset.newproject': 'New project',
    'preset.escape': 'Esc',
  },
  de: {
    'status.idle': 'bereit',
    'status.busy': 'arbeitet',
    'status.starting': 'startet',
    'status.waiting_input': 'WARTET',
    'status.blocked': 'blockiert',
    'status.rate_limited': 'Limit',
    'status.degraded': 'gestört',
    'status.failed': 'Fehler',
    'status.offline': 'offline',
    apiOff: 'API aus',
    appClosed: 'App zu?',
    appNotOpen: 'App nicht offen',
    focusRefused: 'Fokus verweigert',
    checkShortcut: 'Kürzel prüfen',
    error: 'Fehler',
    connecting: 'verbinde',
    pickAgent: 'Agent wählen',
    agent: 'Agent',
    notFound: 'nicht da',
    pickProject: 'Projekt wählen',
    project: 'Projekt',
    notOpen: 'nicht offen',
    nWaiting: '{n} wartet',
    nWorking: '{n} arbeitet',
    quiet: 'ruhig',
    inbox: 'Inbox',
    waiting: 'wartet',
    yes: 'Ja',
    always: 'Immer ja',
    no: 'Nein',
    confirm: 'Bestätigen',
    answer: 'Antwort',
    noneWaiting: 'Keiner wartet',
    dictate: 'Diktat',
    recording: 'Aufnahme',
    stop: 'Stopp',
    send: 'Senden',
    sendIn: 'Senden\nin {n} s',
    notSent: 'Nicht gesendet',
    prompt: 'Prompt',
    noText: 'Text fehlt',
    agentWaiting: 'Agent wartet',
    shortcut: 'Kürzel',
    shortcutMissing: 'Kürzel?',
    screenshot: 'Screenshot',
    voice: 'Voice',
    'preset.palette': 'Suche',
    'preset.openspace': 'Open Space',
    'preset.sidebar': 'Seitenleiste',
    'preset.newproject': 'Neues Projekt',
    'preset.escape': 'Esc',
  },
};

let lang = 'en';

/** Picks the dictionary for a Stream Deck language code ("de", "en", "zh_CN", ...). */
function setLanguage(code) {
  const base = String(code || '').toLowerCase().split(/[-_]/)[0];
  lang = STRINGS[base] ? base : 'en';
  return lang;
}

/** Reads the language from Stream Deck's -info launch argument (JSON). */
function languageFromInfo(info) {
  try {
    const parsed = typeof info === 'string' ? JSON.parse(info) : info;
    return (parsed && parsed.application && parsed.application.language) || 'en';
  } catch {
    return 'en';
  }
}

function getLanguage() {
  return lang;
}

/** Translated text; "{n}"-style placeholders are filled from vars. */
function t(key, vars) {
  let s = STRINGS[lang][key];
  if (s === undefined) s = STRINGS.en[key];
  if (s === undefined) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return s;
}

module.exports = { t, setLanguage, getLanguage, languageFromInfo, STRINGS };
