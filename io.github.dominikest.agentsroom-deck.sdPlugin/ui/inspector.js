/* AgentsRoom Deck - property inspector (one page for every action). */
'use strict';

const P = 'io.github.dominikest.agentsroom-deck.';

// UI texts in the Stream Deck language: English by default, German for "de".
const TEXTS = {
  en: {
    chordNote: 'Format like <code>Ctrl+Shift+D</code>, <code>Alt+Shift+V</code>, <code>Esc</code>, <code>F8</code>.',
    label: 'Label',
    mode: 'Mode',
    modeHold: 'Hold = talk',
    modeToggle: 'Press = start, press again = stop',
    after: 'Afterwards',
    afterTap: 'Key turns into "Send" (tap = send)',
    afterAuto: 'Send automatically after a delay',
    afterNone: 'Do not send, keep the draft',
    delay: 'Delay (s)',
    noteAuto: 'AgentsRoom does not report when the text has been inserted: the delay must cover the transcription (2–3 s for short sentences, more for long takes). Tapping during the countdown cancels.',
    noteTap: 'After you release the key it glows green for 20 s: a short tap sends the text, holding again dictates more. Only takes of 1 s or more arm sending, so an accidental tap never sends an old draft.',
    dictateShortcut: 'Dictation shortcut',
    stopShortcut: 'Stop shortcut',
    noteDictateShortcut: 'Must match AgentsRoom: Settings › Keyboard shortcuts › Dictation. ',
    key: 'Key',
    noteSend: 'Brings AgentsRoom to the front and presses Enter: the focused agent\'s draft is sent. Careful: if the focus is in the terminal of an agent with an open permission prompt, Enter confirms the highlighted option.',
    answer: 'Answer',
    answerYes: 'Yes, once (key 1)',
    answerAlways: 'Yes, don\'t ask again (key 2)',
    answerNo: 'No (Esc)',
    answerEnter: 'Highlighted option (Enter)',
    answerCustom: 'Custom key …',
    customKey: 'Custom key',
    noteAnswer: 'Usual keys of the permission prompt: 1 = Yes, 2 = Yes and don\'t ask again, Esc = No. If your agent uses other keys (e.g. <code>y</code> / <code>a</code> / <code>n</code>), pick "Custom key".',
    safety: 'Safety',
    requireWaiting: 'Only answer when an agent is really waiting',
    noteRequireWaiting: 'Recommended. Needs the status API. Without the check the key could land in an ordinary input field.',
    inboxShortcut: 'Inbox shortcut',
    noteInbox: 'Shows how many agents (all projects, your other computers included) are waiting for you. Press to jump to the oldest one.',
    labelAgentPlaceholder: 'empty = agent name',
    hold: 'Hold',
    holdToDictate: 'Hold = dictate to this agent',
    noteColors: 'Colors: green ready, blue working, red waiting for you, orange problem, grey offline.',
    labelProjectPlaceholder: 'empty = project name',
    text: 'Text',
    textPlaceholder: 'e.g. Continue, then run the tests.',
    delivery: 'Delivery',
    deliveryType: 'Type it in (focused or chosen agent)',
    deliveryWebhook: 'Webhook trigger (specific agent, queued)',
    send: 'Send',
    pressEnter: 'Press Enter afterwards',
    notePromptType: 'Without an agent the text goes to the focused agent. If the chosen agent is waiting for an answer, nothing is typed.',
    webhookUrl: 'Webhook URL',
    signingSecret: 'Signing secret',
    notePromptWebhook: 'In AgentsRoom: Triggers › New trigger › Webhook, "Any service (JSON)", executor "Existing project agent", anti-burst "One run per call", prompt <code>{{event.body}}</code>. Enter the URL and secret here. The secret is stored in the Stream Deck profile on this computer.',
    shortcut: 'Shortcut',
    noteScreenshot: 'AgentsRoom › Settings › Composer › Screen region capture. ',
    noteVoice: 'Only works while an agent\'s Voice Mode panel is open (Settings › Composer › Voice push-to-talk).',
    function: 'Function',
    presetPalette: 'Search / command palette (Ctrl+K)',
    presetOpenspace: 'Open Space (Ctrl+Shift+O)',
    presetSidebar: 'Sidebar (Ctrl+B)',
    presetNewproject: 'New project (Ctrl+N)',
    presetEscape: 'Esc (interrupt agent)',
    presetCustom: 'Custom shortcut …',
    window: 'Window',
    focusFirst: 'Bring AgentsRoom to the front first',
    labelPresetPlaceholder: 'empty = function name',
    noteEscape: 'Esc goes to the focused field: in the terminal of a working agent it interrupts its answer.',
    project: 'Project',
    agent: 'Agent',
    noProject: '— none (focused agent) —',
    pickProject: '— pick a project —',
    noAgent: '— none (focused agent) —',
    pickAgent: '— pick an agent —',
    projectFirst: '— pick a project first —',
    temporary: 'temporary',
    loading: 'loading …',
    notFound: 'not found',
    reload: 'Reload',
    connected: 'Connected to AgentsRoom: {busy} working, {waiting} waiting.',
    apiOff: 'The <b>Local status API</b> is off. Turn it on in AgentsRoom: <code>Settings › Dev tools › Local status API</code>. This key then shows the live status.',
    noAnswer: 'AgentsRoom does not answer: ',
    unknownError: 'unknown error',
    appClosed: 'is the app running?',
  },
  de: {
    chordNote: 'Format wie <code>Ctrl+Shift+D</code>, <code>Alt+Shift+V</code>, <code>Esc</code>, <code>F8</code>.',
    label: 'Beschriftung',
    mode: 'Modus',
    modeHold: 'Gedrückt halten = sprechen',
    modeToggle: 'Drücken = Start, nochmal = Stopp',
    after: 'Danach',
    afterTap: 'Taste wird zu „Senden“ (antippen = abschicken)',
    afterAuto: 'Automatisch senden nach Wartezeit',
    afterNone: 'Nicht senden, nur Entwurf',
    delay: 'Wartezeit (s)',
    noteAuto: 'AgentsRoom meldet nicht, wann der Text eingefügt ist: die Wartezeit muss für die Umwandlung reichen (kurze Sätze 2–3 s, lange Aufnahmen mehr). Antippen während des Countdowns bricht ab.',
    noteTap: 'Nach dem Loslassen leuchtet die Taste 20 s grün: kurz antippen schickt den Text ab, erneut halten diktiert weiter. Erst ab 1 s Aufnahme, damit ein versehentlicher Tipper nie einen alten Entwurf sendet.',
    dictateShortcut: 'Diktat-Kürzel',
    stopShortcut: 'Stopp-Kürzel',
    noteDictateShortcut: 'Muss zu AgentsRoom passen: Einstellungen › Tastenkürzel › Diktat. ',
    key: 'Taste',
    noteSend: 'Holt AgentsRoom nach vorne und drückt Enter: der Entwurf des fokussierten Agenten wird abgeschickt. Achtung: steht der Fokus im Terminal eines Agenten mit offener Rechte-Abfrage, bestätigt Enter die markierte Option.',
    answer: 'Antwort',
    answerYes: 'Ja, einmal (Taste 1)',
    answerAlways: 'Ja, nicht mehr fragen (Taste 2)',
    answerNo: 'Nein (Esc)',
    answerEnter: 'Markierte Option (Enter)',
    answerCustom: 'Eigene Taste …',
    customKey: 'Eigene Taste',
    noteAnswer: 'Übliche Belegung der Rechte-Abfrage: 1 = Ja, 2 = Ja und nicht mehr fragen, Esc = Nein. Nutzt dein Agent andere Tasten (z. B. <code>y</code> / <code>a</code> / <code>n</code>), wähle „Eigene Taste“.',
    safety: 'Sicherheit',
    requireWaiting: 'Nur senden, wenn ein Agent wirklich wartet',
    noteRequireWaiting: 'Empfohlen. Braucht die Status-API. Ohne Prüfung kann die Taste in einem normalen Eingabefeld landen.',
    inboxShortcut: 'Inbox-Kürzel',
    noteInbox: 'Zeigt, wie viele Agenten (alle Projekte, auch auf deinen anderen Rechnern) auf dich warten. Drücken springt zum ältesten.',
    labelAgentPlaceholder: 'leer = Name des Agenten',
    hold: 'Halten',
    holdToDictate: 'Gedrückt halten = an diesen Agenten diktieren',
    noteColors: 'Farben: grün bereit, blau arbeitet, rot wartet auf dich, orange Problem, grau offline.',
    labelProjectPlaceholder: 'leer = Projektname',
    text: 'Text',
    textPlaceholder: 'z. B. Mach weiter und führe danach die Tests aus.',
    delivery: 'Zustellung',
    deliveryType: 'Eintippen (fokussierter oder gewählter Agent)',
    deliveryWebhook: 'Webhook-Trigger (bestimmter Agent, wartet in der Schlange)',
    send: 'Senden',
    pressEnter: 'Danach Enter drücken',
    notePromptType: 'Ohne Agent geht der Text an den gerade fokussierten Agenten. Wartet der gewählte Agent auf eine Antwort, wird nichts getippt.',
    webhookUrl: 'Webhook-URL',
    signingSecret: 'Signing secret',
    notePromptWebhook: 'In AgentsRoom: Trigger › Neuer Trigger › Webhook, „Any service (JSON)“, Ausführer „Existing project agent“, Anti-burst „One run per call“, Prompt <code>{{event.body}}</code>. URL und Secret hier eintragen. Das Secret liegt im Stream-Deck-Profil dieses Rechners.',
    shortcut: 'Kürzel',
    noteScreenshot: 'AgentsRoom › Einstellungen › Composer › Screen region capture. ',
    noteVoice: 'Wirkt nur, solange das Voice-Mode-Panel eines Agenten offen ist (Einstellungen › Composer › Voice push-to-talk).',
    function: 'Funktion',
    presetPalette: 'Suche / Befehlspalette (Ctrl+K)',
    presetOpenspace: 'Open Space (Ctrl+Shift+O)',
    presetSidebar: 'Seitenleiste (Ctrl+B)',
    presetNewproject: 'Neues Projekt (Ctrl+N)',
    presetEscape: 'Esc (Agent unterbrechen)',
    presetCustom: 'Eigenes Kürzel …',
    window: 'Fenster',
    focusFirst: 'AgentsRoom vorher nach vorne holen',
    labelPresetPlaceholder: 'leer = Name der Funktion',
    noteEscape: 'Esc geht an das fokussierte Feld: im Terminal eines arbeitenden Agenten unterbricht es dessen Antwort.',
    project: 'Projekt',
    agent: 'Agent',
    noProject: '— keins (fokussierter Agent) —',
    pickProject: '— Projekt wählen —',
    noAgent: '— keiner (fokussierter Agent) —',
    pickAgent: '— Agent wählen —',
    projectFirst: '— erst Projekt wählen —',
    temporary: 'temporär',
    loading: 'lädt …',
    notFound: 'nicht gefunden',
    reload: 'Neu laden',
    connected: 'Verbunden mit AgentsRoom: {busy} arbeitet, {waiting} wartet.',
    apiOff: 'Die <b>Local status API</b> ist aus. In AgentsRoom einschalten: <code>Einstellungen › Dev tools › Local status API</code>. Danach zeigt diese Taste den Live-Status.',
    noAnswer: 'AgentsRoom antwortet nicht: ',
    unknownError: 'unbekannter Fehler',
    appClosed: 'läuft die App?',
  },
};

let T = TEXTS.en;

function setLanguage(info) {
  let code = 'en';
  try {
    const parsed = typeof info === 'string' ? JSON.parse(info) : info;
    code = (parsed && parsed.application && parsed.application.language) || 'en';
  } catch {
    /* keep English */
  }
  const base = String(code).toLowerCase().split(/[-_]/)[0];
  T = TEXTS[base] || TEXTS.en;
  document.documentElement.lang = TEXTS[base] ? base : 'en';
}

// Field schema per action. "when" hides a field unless it returns true.
function buildSchemas() {
  return {
  [P + 'dictate']: [
    { key: 'mode', type: 'select', label: T.mode, options: [['hold', T.modeHold], ['toggle', T.modeToggle]] },
    { key: 'sendMode', type: 'select', label: T.after, options: [['tap', T.afterTap], ['auto', T.afterAuto], ['none', T.afterNone]] },
    { key: 'autoSendDelay', type: 'text', label: T.delay, placeholder: '3', when: (s) => s.sendMode === 'auto' },
    { type: 'note', html: T.noteAuto, when: (s) => s.sendMode === 'auto' },
    { type: 'note', html: T.noteTap, when: (s) => s.sendMode !== 'auto' && s.sendMode !== 'none' },
    { key: 'label', type: 'text', label: T.label },
    { key: 'startShortcut', type: 'chord', label: T.dictateShortcut },
    { key: 'stopShortcut', type: 'chord', label: T.stopShortcut, when: (s) => s.mode === 'toggle' },
    { type: 'note', html: T.noteDictateShortcut + T.chordNote },
  ],
  [P + 'send']: [
    { key: 'label', type: 'text', label: T.label },
    { key: 'shortcut', type: 'chord', label: T.key },
    { type: 'note', html: T.noteSend },
  ],
  [P + 'approve']: [
    { type: 'api' },
    {
      key: 'answer',
      type: 'select',
      label: T.answer,
      options: [['yes', T.answerYes], ['always', T.answerAlways], ['no', T.answerNo], ['enter', T.answerEnter], ['custom', T.answerCustom]],
    },
    { key: 'customKey', type: 'chord', label: T.customKey, when: (s) => s.answer === 'custom' },
    { type: 'note', html: T.noteAnswer },
    { key: 'requireWaiting', type: 'check', label: T.safety, text: T.requireWaiting },
    { type: 'note', html: T.noteRequireWaiting },
    { key: 'label', type: 'text', label: T.label },
    { key: 'inboxShortcut', type: 'chord', label: T.inboxShortcut },
  ],
  [P + 'inbox']: [
    { type: 'api' },
    { type: 'note', html: T.noteInbox },
    { key: 'shortcut', type: 'chord', label: T.inboxShortcut },
  ],
  [P + 'agent']: [
    { type: 'api' },
    { type: 'project' },
    { type: 'agent' },
    { key: 'label', type: 'text', label: T.label, placeholder: T.labelAgentPlaceholder },
    { key: 'holdToDictate', type: 'check', label: T.hold, text: T.holdToDictate },
    { key: 'dictateShortcut', type: 'chord', label: T.dictateShortcut, when: (s) => s.holdToDictate },
    { type: 'note', html: T.noteColors },
  ],
  [P + 'project']: [
    { type: 'api' },
    { type: 'project' },
    { key: 'label', type: 'text', label: T.label, placeholder: T.labelProjectPlaceholder },
  ],
  [P + 'prompt']: [
    { key: 'text', type: 'textarea', label: T.text, placeholder: T.textPlaceholder },
    { key: 'label', type: 'text', label: T.label },
    { key: 'mode', type: 'select', label: T.delivery, options: [['type', T.deliveryType], ['webhook', T.deliveryWebhook]] },
    { key: 'pressEnter', type: 'check', label: T.send, text: T.pressEnter, when: (s) => s.mode !== 'webhook' },
    { type: 'project', optional: true, when: (s) => s.mode !== 'webhook' },
    { type: 'agent', optional: true, when: (s) => s.mode !== 'webhook' },
    { type: 'note', html: T.notePromptType, when: (s) => s.mode !== 'webhook' },
    { key: 'webhookUrl', type: 'text', label: T.webhookUrl, placeholder: 'https://…', when: (s) => s.mode === 'webhook' },
    { key: 'webhookSecret', type: 'password', label: T.signingSecret, when: (s) => s.mode === 'webhook' },
    { type: 'note', html: T.notePromptWebhook, when: (s) => s.mode === 'webhook' },
  ],
  [P + 'screenshot']: [
    { key: 'label', type: 'text', label: T.label },
    { key: 'shortcut', type: 'chord', label: T.shortcut },
    { type: 'note', html: T.noteScreenshot + T.chordNote },
  ],
  [P + 'voice']: [
    { key: 'label', type: 'text', label: T.label },
    { key: 'shortcut', type: 'chord', label: T.shortcut },
    { type: 'note', html: T.noteVoice },
  ],
  [P + 'hotkey']: [
    {
      key: 'preset',
      type: 'select',
      label: T.function,
      options: [['palette', T.presetPalette], ['openspace', T.presetOpenspace], ['sidebar', T.presetSidebar], ['newproject', T.presetNewproject], ['escape', T.presetEscape], ['custom', T.presetCustom]],
    },
    { key: 'shortcut', type: 'chord', label: T.shortcut, when: (s) => s.preset === 'custom' },
    { key: 'focus', type: 'check', label: T.window, text: T.focusFirst },
    { key: 'label', type: 'text', label: T.label, placeholder: T.labelPresetPlaceholder },
    { type: 'note', html: T.noteEscape, when: (s) => s.preset === 'escape' },
  ],
  };
}

let SCHEMAS = {};
let ws = null;
let piUUID = null;
let actionUUID = null;
let settings = {};
let projects = null;
let agents = null;
let apiState = null;
let saveTimer = null;

// Called by Stream Deck.
// eslint-disable-next-line no-unused-vars
function connectElgatoStreamDeckSocket(port, uuid, registerEvent, info, actionInfo) {
  setLanguage(info);
  SCHEMAS = buildSchemas();
  piUUID = uuid;
  const ai = JSON.parse(actionInfo);
  actionUUID = ai.action;
  settings = (ai.payload && ai.payload.settings) || {};
  ws = new WebSocket('ws://127.0.0.1:' + port);
  ws.onopen = () => {
    ws.send(JSON.stringify({ event: registerEvent, uuid }));
    toPlugin({ type: 'getSettings' });
    const schema = SCHEMAS[actionUUID] || [];
    if (schema.some((f) => f.type === 'api' || f.type === 'project')) toPlugin({ type: 'getStatus' });
    if (schema.some((f) => f.type === 'project')) toPlugin({ type: 'getProjects' });
    if (settings.projectId && schema.some((f) => f.type === 'agent')) toPlugin({ type: 'getAgents', projectId: settings.projectId });
    render();
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.event === 'didReceiveSettings') {
      settings = (msg.payload && msg.payload.settings) || settings;
      render();
    } else if (msg.event === 'sendToPropertyInspector') {
      onPluginMessage(msg.payload || {});
    }
  };
}

function toPlugin(payload) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ action: actionUUID, event: 'sendToPlugin', context: piUUID, payload }));
}

function save(immediate) {
  clearTimeout(saveTimer);
  const doSave = () => ws && ws.readyState === 1 && ws.send(JSON.stringify({ event: 'setSettings', context: piUUID, payload: settings }));
  if (immediate) doSave();
  else saveTimer = setTimeout(doSave, 350);
}

function onPluginMessage(m) {
  if (m.type === 'settings') {
    settings = Object.assign({}, m.settings, settings);
    render();
  } else if (m.type === 'status') {
    apiState = m;
    renderBanner();
  } else if (m.type === 'projects') {
    projects = m.ok ? m.projects : [];
    if (!m.ok) apiState = { ok: false, error: m.error };
    renderBanner();
    render();
  } else if (m.type === 'agents' && m.projectId === settings.projectId) {
    agents = m.ok ? m.agents : [];
    render();
  }
}

function renderBanner() {
  const el = document.getElementById('banner');
  const schema = SCHEMAS[actionUUID] || [];
  if (!schema.some((f) => f.type === 'api' || f.type === 'project')) {
    el.hidden = true;
    return;
  }
  if (!apiState) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (apiState.ok) {
    el.className = 'banner ok';
    const t = apiState.totals || {};
    el.textContent = T.connected.replace('{busy}', t.busy || 0).replace('{waiting}', t.waiting_input || 0);
  } else if (apiState.error && apiState.error.code === 'api_off') {
    el.className = 'banner';
    el.innerHTML = T.apiOff;
  } else {
    el.className = 'banner';
    const code = apiState.error && apiState.error.code;
    el.textContent = T.noAnswer + (code === 'unreachable' ? T.appClosed : (apiState.error && apiState.error.message) || T.unknownError);
  }
}

function render() {
  const form = document.getElementById('form');
  const schema = SCHEMAS[actionUUID] || [];
  const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  form.innerHTML = '';
  for (const f of schema) {
    if (f.when && !f.when(settings)) continue;
    if (f.type === 'api') continue;
    if (f.type === 'note') {
      const n = document.createElement('div');
      n.className = 'note';
      n.innerHTML = f.html;
      form.appendChild(n);
      continue;
    }
    const name = document.createElement('label');
    name.className = 'name';
    form.appendChild(name);
    let control;
    if (f.type === 'project') {
      name.textContent = T.project;
      control = pickerRow(
        projects,
        settings.projectId,
        settings.projectName,
        f.optional ? T.noProject : T.pickProject,
        (id, label) => {
          settings.projectId = id;
          settings.projectName = id ? label : '';
          settings.agentId = '';
          settings.agentName = '';
          agents = null;
          save(true);
          if (id) toPlugin({ type: 'getAgents', projectId: id });
          render();
        },
        () => toPlugin({ type: 'getProjects' }),
      );
    } else if (f.type === 'agent') {
      name.textContent = T.agent;
      const list = settings.projectId ? agents : [];
      control = pickerRow(
        list && list.map((a) => ({ id: a.id, name: a.name + (a.machine ? ' (' + a.machine + ')' : '') + (a.temporary ? ' · ' + T.temporary : '') })),
        settings.agentId,
        settings.agentName,
        settings.projectId ? (f.optional ? T.noAgent : T.pickAgent) : T.projectFirst,
        (id, label) => {
          settings.agentId = id;
          settings.agentName = id ? label.replace(' · ' + T.temporary, '').replace(/ \(.*\)$/, '') : '';
          save(true);
          render();
        },
        () => settings.projectId && toPlugin({ type: 'getAgents', projectId: settings.projectId }),
      );
    } else {
      name.textContent = f.label;
      control = field(f);
    }
    form.appendChild(control);
  }
  if (active) {
    const el = form.querySelector('[data-key="' + active + '"]');
    if (el) {
      el.focus();
      if (typeof el.selectionStart === 'number') el.selectionStart = el.selectionEnd = el.value.length;
    }
  }
}

function pickerRow(items, selectedId, selectedName, placeholder, onPick, onRefresh) {
  const row = document.createElement('div');
  row.className = 'row-inline';
  const sel = document.createElement('select');
  const empty = new Option(items === null ? T.loading : placeholder, '');
  sel.add(empty);
  const seen = new Set();
  for (const it of items || []) {
    sel.add(new Option(it.name, it.id));
    seen.add(it.id);
  }
  if (selectedId && !seen.has(selectedId)) sel.add(new Option((selectedName || selectedId) + ' (' + T.notFound + ')', selectedId));
  sel.value = selectedId || '';
  sel.onchange = () => onPick(sel.value, sel.selectedOptions[0] ? sel.selectedOptions[0].text : '');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = T.reload;
  btn.textContent = '↻';
  btn.onclick = onRefresh;
  row.append(sel, btn);
  return row;
}

function field(f) {
  const value = settings[f.key];
  if (f.type === 'select') {
    const sel = document.createElement('select');
    sel.dataset.key = f.key;
    for (const [v, t] of f.options) sel.add(new Option(t, v));
    sel.value = value != null ? value : f.options[0][0];
    sel.onchange = () => {
      settings[f.key] = sel.value;
      save(true);
      render();
    };
    return sel;
  }
  if (f.type === 'check') {
    const wrap = document.createElement('label');
    wrap.className = 'check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.key = f.key;
    cb.checked = value !== false;
    cb.onchange = () => {
      settings[f.key] = cb.checked;
      save(true);
      render();
    };
    wrap.append(cb, document.createTextNode(f.text || ''));
    return wrap;
  }
  const el = document.createElement(f.type === 'textarea' ? 'textarea' : 'input');
  if (f.type !== 'textarea') el.type = f.type === 'password' ? 'password' : 'text';
  el.dataset.key = f.key;
  el.value = value != null ? value : '';
  if (f.placeholder) el.placeholder = f.placeholder;
  if (f.type === 'chord') el.spellcheck = false;
  el.oninput = () => {
    settings[f.key] = el.value;
    if (f.type === 'chord') el.classList.toggle('invalid', !looksLikeChord(el.value));
    save(false);
  };
  if (f.type === 'chord') el.classList.toggle('invalid', !looksLikeChord(el.value));
  return el;
}

// Light client-side check; the plugin does the real parsing.
function looksLikeChord(v) {
  const parts = String(v || '').split('+').map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return false;
  const mods = ['ctrl', 'control', 'strg', 'commandorcontrol', 'cmdorctrl', 'mod', 'shift', 'umschalt', 'alt', 'option', 'win', 'super', 'meta'];
  const named = ['enter', 'return', 'esc', 'escape', 'space', 'leertaste', 'tab', 'backspace', 'delete', 'del', 'entf', 'insert', 'einfg', 'home', 'pos1', 'end', 'ende', 'pageup', 'pagedown', 'up', 'down', 'left', 'right', 'plus', 'minus', 'comma', 'period'];
  const keys = parts.filter((p) => !mods.includes(p));
  if (keys.length > 1) return false;
  return keys.every((k) => named.includes(k) || /^[a-z0-9]$/.test(k) || /^f([1-9]|1[0-9]|2[0-4])$/.test(k) || /^num[0-9]$/.test(k));
}
