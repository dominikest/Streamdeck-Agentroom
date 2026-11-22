/* AgentsRoom Deck - property inspector (one page for every action). */
'use strict';

const P = 'io.github.dominikest.agentsroom-deck.';

const CHORD_NOTE = 'Format wie <code>Ctrl+Shift+D</code>, <code>Alt+Shift+V</code>, <code>Esc</code>, <code>F8</code>.';

// Field schema per action. "when" hides a field unless it returns true.
const SCHEMAS = {
  [P + 'dictate']: [
    { key: 'mode', type: 'select', label: 'Modus', options: [['hold', 'Gedrückt halten = sprechen'], ['toggle', 'Drücken = Start, nochmal = Stopp']] },
    {
      key: 'sendMode',
      type: 'select',
      label: 'Danach',
      options: [['tap', 'Taste wird zu „Senden“ (antippen = abschicken)'], ['auto', 'Automatisch senden nach Wartezeit'], ['none', 'Nicht senden, nur Entwurf']],
    },
    { key: 'autoSendDelay', type: 'text', label: 'Wartezeit (s)', placeholder: '3', when: (s) => s.sendMode === 'auto' },
    {
      type: 'note',
      html: 'AgentsRoom meldet nicht, wann der Text eingefügt ist: die Wartezeit muss für die Umwandlung reichen (kurze Sätze 2–3 s, lange Aufnahmen mehr). Antippen während des Countdowns bricht ab.',
      when: (s) => s.sendMode === 'auto',
    },
    {
      type: 'note',
      html: 'Nach dem Loslassen leuchtet die Taste 20 s grün: kurz antippen schickt den Text ab, erneut halten diktiert weiter. Erst ab 1 s Aufnahme, damit ein versehentlicher Tipper nie einen alten Entwurf sendet.',
      when: (s) => s.sendMode !== 'auto' && s.sendMode !== 'none',
    },
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'startShortcut', type: 'chord', label: 'Diktat-Kürzel' },
    { key: 'stopShortcut', type: 'chord', label: 'Stopp-Kürzel', when: (s) => s.mode === 'toggle' },
    { type: 'note', html: 'Muss zu AgentsRoom passen: Einstellungen › Tastenkürzel › Diktat. ' + CHORD_NOTE },
  ],
  [P + 'send']: [
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'shortcut', type: 'chord', label: 'Taste' },
    { type: 'note', html: 'Holt AgentsRoom nach vorne und drückt Enter: der Entwurf des fokussierten Agenten wird abgeschickt. Achtung: steht der Fokus im Terminal eines Agenten mit offener Rechte-Abfrage, bestätigt Enter die markierte Option.' },
  ],
  [P + 'approve']: [
    { type: 'api' },
    {
      key: 'answer',
      type: 'select',
      label: 'Antwort',
      options: [['yes', 'Ja, einmal (Taste 1)'], ['always', 'Ja, nicht mehr fragen (Taste 2)'], ['no', 'Nein (Esc)'], ['enter', 'Markierte Option (Enter)'], ['custom', 'Eigene Taste …']],
    },
    { key: 'customKey', type: 'chord', label: 'Eigene Taste', when: (s) => s.answer === 'custom' },
    { type: 'note', html: 'Übliche Belegung der Rechte-Abfrage: 1 = Ja, 2 = Ja und nicht mehr fragen, Esc = Nein. Nutzt dein Agent andere Tasten (z. B. <code>y</code> / <code>a</code> / <code>n</code>), wähle „Eigene Taste“.' },
    { key: 'requireWaiting', type: 'check', label: 'Sicherheit', text: 'Nur senden, wenn ein Agent wirklich wartet' },
    { type: 'note', html: 'Empfohlen. Braucht die Status-API. Ohne Prüfung kann die Taste in einem normalen Eingabefeld landen.' },
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'inboxShortcut', type: 'chord', label: 'Inbox-Kürzel' },
  ],
  [P + 'inbox']: [
    { type: 'api' },
    { type: 'note', html: 'Zeigt, wie viele Agenten (alle Projekte, auch auf deinen anderen Rechnern) auf dich warten. Drücken springt zum ältesten.' },
    { key: 'shortcut', type: 'chord', label: 'Inbox-Kürzel' },
  ],
  [P + 'agent']: [
    { type: 'api' },
    { type: 'project' },
    { type: 'agent' },
    { key: 'label', type: 'text', label: 'Beschriftung', placeholder: 'leer = Name des Agenten' },
    { key: 'holdToDictate', type: 'check', label: 'Halten', text: 'Gedrückt halten = an diesen Agenten diktieren' },
    { key: 'dictateShortcut', type: 'chord', label: 'Diktat-Kürzel', when: (s) => s.holdToDictate },
    { type: 'note', html: 'Farben: grün bereit, blau arbeitet, rot wartet auf dich, orange Problem, grau offline.' },
  ],
  [P + 'project']: [
    { type: 'api' },
    { type: 'project' },
    { key: 'label', type: 'text', label: 'Beschriftung', placeholder: 'leer = Projektname' },
  ],
  [P + 'prompt']: [
    { key: 'text', type: 'textarea', label: 'Text', placeholder: 'z. B. Mach weiter und führe danach die Tests aus.' },
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'mode', type: 'select', label: 'Zustellung', options: [['type', 'Eintippen (fokussierter oder gewählter Agent)'], ['webhook', 'Webhook-Trigger (bestimmter Agent, wartet in der Schlange)']] },
    { key: 'pressEnter', type: 'check', label: 'Senden', text: 'Danach Enter drücken', when: (s) => s.mode !== 'webhook' },
    { type: 'project', optional: true, when: (s) => s.mode !== 'webhook' },
    { type: 'agent', optional: true, when: (s) => s.mode !== 'webhook' },
    { type: 'note', html: 'Ohne Agent geht der Text an den gerade fokussierten Agenten. Wartet der gewählte Agent auf eine Antwort, wird nichts getippt.', when: (s) => s.mode !== 'webhook' },
    { key: 'webhookUrl', type: 'text', label: 'Webhook-URL', placeholder: 'https://…', when: (s) => s.mode === 'webhook' },
    { key: 'webhookSecret', type: 'password', label: 'Signing secret', when: (s) => s.mode === 'webhook' },
    {
      type: 'note',
      html: 'In AgentsRoom: Trigger › Neuer Trigger › Webhook, „Any service (JSON)“, Ausführer „Existing project agent“, Anti-burst „One run per call“, Prompt <code>{{event.body}}</code>. URL und Secret hier eintragen. Das Secret liegt im Stream-Deck-Profil dieses Rechners.',
      when: (s) => s.mode === 'webhook',
    },
  ],
  [P + 'screenshot']: [
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'shortcut', type: 'chord', label: 'Kürzel' },
    { type: 'note', html: 'AgentsRoom › Einstellungen › Composer › Screen region capture. ' + CHORD_NOTE },
  ],
  [P + 'voice']: [
    { key: 'label', type: 'text', label: 'Beschriftung' },
    { key: 'shortcut', type: 'chord', label: 'Kürzel' },
    { type: 'note', html: 'Wirkt nur, solange das Voice-Mode-Panel eines Agenten offen ist (Einstellungen › Composer › Voice push-to-talk).' },
  ],
  [P + 'hotkey']: [
    {
      key: 'preset',
      type: 'select',
      label: 'Funktion',
      options: [['palette', 'Suche / Befehlspalette (Ctrl+K)'], ['openspace', 'Open Space (Ctrl+Shift+O)'], ['sidebar', 'Seitenleiste (Ctrl+B)'], ['newproject', 'Neues Projekt (Ctrl+N)'], ['escape', 'Esc (Agent unterbrechen)'], ['custom', 'Eigenes Kürzel …']],
    },
    { key: 'shortcut', type: 'chord', label: 'Kürzel', when: (s) => s.preset === 'custom' },
    { key: 'focus', type: 'check', label: 'Fenster', text: 'AgentsRoom vorher nach vorne holen' },
    { key: 'label', type: 'text', label: 'Beschriftung', placeholder: 'leer = Name der Funktion' },
    { type: 'note', html: 'Esc geht an das fokussierte Feld: im Terminal eines arbeitenden Agenten unterbricht es dessen Antwort.', when: (s) => s.preset === 'escape' },
  ],
};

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
    el.textContent = 'Verbunden mit AgentsRoom: ' + (t.busy || 0) + ' arbeitet, ' + (t.waiting_input || 0) + ' wartet.';
  } else if (apiState.error && apiState.error.code === 'api_off') {
    el.className = 'banner';
    el.innerHTML = 'Die <b>Local status API</b> ist aus. In AgentsRoom einschalten: <code>Einstellungen › Dev tools › Local status API</code>. Danach zeigt diese Taste den Live-Status.';
  } else {
    el.className = 'banner';
    el.textContent = 'AgentsRoom antwortet nicht: ' + ((apiState.error && apiState.error.message) || 'unbekannter Fehler');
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
      name.textContent = 'Projekt';
      control = pickerRow(
        projects,
        settings.projectId,
        settings.projectName,
        f.optional ? '— keins (fokussierter Agent) —' : '— Projekt wählen —',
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
      name.textContent = 'Agent';
      const list = settings.projectId ? agents : [];
      control = pickerRow(
        list && list.map((a) => ({ id: a.id, name: a.name + (a.machine ? ' (' + a.machine + ')' : '') + (a.temporary ? ' · temporär' : '') })),
        settings.agentId,
        settings.agentName,
        settings.projectId ? (f.optional ? '— keiner (fokussierter Agent) —' : '— Agent wählen —') : '— erst Projekt wählen —',
        (id, label) => {
          settings.agentId = id;
          settings.agentName = id ? label.replace(/ \(.*\)$| · temporär$/g, '') : '';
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
  const empty = new Option(items === null ? 'lädt …' : placeholder, '');
  sel.add(empty);
  const seen = new Set();
  for (const it of items || []) {
    sel.add(new Option(it.name, it.id));
    seen.add(it.id);
  }
  if (selectedId && !seen.has(selectedId)) sel.add(new Option((selectedName || selectedId) + ' (nicht gefunden)', selectedId));
  sel.value = selectedId || '';
  sel.onchange = () => onPick(sel.value, sel.selectedOptions[0] ? sel.selectedOptions[0].text : '');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = 'Neu laden';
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
