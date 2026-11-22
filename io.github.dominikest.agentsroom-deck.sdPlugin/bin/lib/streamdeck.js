'use strict';

// Minimal Stream Deck SDK v2 connection, no dependencies (Node 24 has a global
// WebSocket). Stream Deck starts the plugin as:
//   node plugin.js -port <n> -pluginUUID <uuid> -registerEvent <event> -info <json>

const log = require('./log');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length - 1; i++) {
    const k = argv[i];
    if (k === '-port' || k === '-pluginUUID' || k === '-registerEvent' || k === '-info') {
      out[k.slice(1)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

class StreamDeck {
  constructor() {
    this.args = parseArgs(process.argv.slice(2));
    this.ws = null;
    this.handlers = new Map(); // event -> [fn]
    this.queue = [];
    this.open = false;
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event).push(fn);
  }

  connect() {
    const { port, pluginUUID, registerEvent } = this.args;
    if (!port || !pluginUUID || !registerEvent) {
      throw new Error('Missing Stream Deck launch arguments (-port, -pluginUUID, -registerEvent).');
    }
    this.pluginUUID = pluginUUID;
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.ws.addEventListener('open', () => {
      this.ws.send(JSON.stringify({ event: registerEvent, uuid: pluginUUID }));
      this.open = true;
      for (const msg of this.queue.splice(0)) this.ws.send(msg);
      log.info('connected to Stream Deck on port', port);
    });
    this.ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      } catch (e) {
        log.warn('bad message from Stream Deck', String(e));
        return;
      }
      const list = this.handlers.get(msg.event) || [];
      for (const fn of list) {
        Promise.resolve()
          .then(() => fn(msg))
          .catch((e) => log.error(`handler ${msg.event} failed`, e));
      }
    });
    this.ws.addEventListener('close', () => {
      // Stream Deck closed the socket: it is quitting or restarting the plugin.
      log.info('Stream Deck connection closed, exiting');
      process.emit('agentsroom-deck-shutdown');
      setTimeout(() => process.exit(0), 300);
    });
    this.ws.addEventListener('error', (e) => log.error('websocket error', String(e && e.message)));
  }

  send(obj) {
    const msg = JSON.stringify(obj);
    if (this.open) this.ws.send(msg);
    else this.queue.push(msg);
  }

  setImage(context, image) {
    this.send({ event: 'setImage', context, payload: { image, target: 0 } });
  }
  setTitle(context, title) {
    this.send({ event: 'setTitle', context, payload: { title, target: 0 } });
  }
  setSettings(context, settings) {
    this.send({ event: 'setSettings', context, payload: settings });
  }
  showAlert(context) {
    this.send({ event: 'showAlert', context });
  }
  showOk(context) {
    this.send({ event: 'showOk', context });
  }
  sendToPropertyInspector(action, context, payload) {
    this.send({ event: 'sendToPropertyInspector', action, context, payload });
  }
  logMessage(message) {
    this.send({ event: 'logMessage', payload: { message: String(message).slice(0, 2000) } });
  }
}

module.exports = { StreamDeck };
