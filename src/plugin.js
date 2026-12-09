'use strict';

// AgentsRoom Deck - Stream Deck plugin entry point.
// Zero dependencies: Node 24 (bundled with Stream Deck 7) + Windows PowerShell.

const log = require('./lib/log');
const i18n = require('./lib/i18n');
const { StreamDeck } = require('./lib/streamdeck');
const { InputHelper } = require('./lib/input');
const { LocalApi, StatusHub } = require('./lib/agentsroom');
const { DictateAction } = require('./actions/dictate');
const { ApproveAction } = require('./actions/approve');
const { InboxAction } = require('./actions/inbox');
const { AgentAction } = require('./actions/agent');
const { ProjectAction } = require('./actions/project');
const { PromptAction } = require('./actions/prompt');
const { ScreenshotAction, VoiceAction, HotkeyAction, SendAction } = require('./actions/shortcut');

const sd = new StreamDeck();
i18n.setLanguage(i18n.languageFromInfo(sd.args.info));
const input = new InputHelper();
const api = new LocalApi();
const hub = new StatusHub(api);
const deps = { sd, input, hub, api };

const actions = new Map();
for (const Cls of [DictateAction, SendAction, ApproveAction, InboxAction, AgentAction, ProjectAction, PromptAction, ScreenshotAction, VoiceAction, HotkeyAction]) {
  const a = new Cls(deps);
  actions.set(a.uuid, a);
}

// Which action owns which key, for StatusHub fan-out.
const owners = new Map(); // context -> action

function route(eventName, method) {
  sd.on(eventName, async (msg) => {
    const action = actions.get(msg.action);
    if (!action) return;
    if (eventName === 'willAppear') owners.set(msg.context, action);
    if (eventName === 'willDisappear') owners.delete(msg.context);
    await action[method](msg);
  });
}

route('willAppear', 'onWillAppear');
route('willDisappear', 'onWillDisappear');
route('keyDown', 'onKeyDown');
route('keyUp', 'onKeyUp');
route('didReceiveSettings', 'onDidReceiveSettings');
route('sendToPlugin', 'onSendToPlugin');

hub.on('update', (snap) => {
  for (const context of hub.subscribers.keys()) {
    const action = owners.get(context);
    if (action) action.onStatus(context, snap);
  }
});

sd.on('systemDidWakeUp', () => hub.poll());

function shutdown() {
  input.stop();
}
process.on('agentsroom-deck-shutdown', shutdown);
process.on('exit', shutdown);
process.on('SIGTERM', () => {
  shutdown();
  process.exit(0);
});
process.on('uncaughtException', (e) => log.error('uncaught', e));
process.on('unhandledRejection', (e) => log.error('unhandled rejection', e));

log.info(`starting, node ${process.version}, pid ${process.pid}, language ${i18n.getLanguage()}`);
input.start();
sd.connect();
