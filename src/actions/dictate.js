'use strict';

// Voice dictation into the focused agent's composer (AgentsRoom shortcut
// Ctrl+Shift+D, Escape stops). Two recording modes:
//  - hold   (default): push-to-talk, the chord is held as long as the key is.
//  - toggle: first press starts, second press stops.
//
// AgentsRoom never sends a dictation by itself, and it does not tell the
// outside world when the transcript has landed in the draft. So sending is a
// separate, explicit step ("sendMode"):
//  - tap  (default): after a take the key turns into a green "Send" key for
//          20 s; a short tap presses Enter, holding dictates more.
//  - auto: Enter is pressed a few seconds after the take (countdown on the key,
//          a tap during the countdown cancels).
//  - none: the text stays in the draft.

const { BaseAction } = require('./base');
const { actionKey, C } = require('../lib/render');
const { sleep } = require('../lib/input');
const log = require('../lib/log');
const { t } = require('../lib/i18n');

// AgentsRoom tells a tap (start, keeps recording) from a hold (push-to-talk)
// by how long the chord stays down. Holding at least this long makes every
// press an unambiguous push-to-talk, so a quick tap never leaves the mic open.
const MIN_HOLD_MS = 800;
const MAX_HOLD_MS = 5 * 60 * 1000; // safety: never hold keys longer than this
const TOGGLE_RESET_MS = 10 * 60 * 1000;
// Only a real take arms sending: an accidental tap must never send an old draft.
const MIN_TAKE_FOR_SEND_MS = 1000;
const SEND_WINDOW_MS = 20 * 1000;
// While the key is armed, a press shorter than this is a tap (send / cancel).
const TAP_MS = 250;

class DictateAction extends BaseAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.dictate';
  }

  get defaults() {
    return { mode: 'hold', sendMode: 'tap', autoSendDelay: 3, startShortcut: 'Ctrl+Shift+D', stopShortcut: 'Esc', label: '' };
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const armed = k.state.armed;
    if (armed && armed.kind === 'tap') {
      return this.setImage(context, actionKey({ iconName: 'enter', label: t('send'), bg: C.greenDark, iconColor: C.fg, border: C.green }));
    }
    if (armed && armed.kind === 'auto') {
      const left = Math.max(0, Math.ceil((armed.at - Date.now()) / 1000));
      return this.setImage(context, actionKey({ iconName: 'enter', label: t('sendIn', { n: left }), bg: C.blueDark, iconColor: C.fg, border: C.blue }));
    }
    const live = k.state.holding || k.state.recording;
    this.setImage(
      context,
      actionKey({
        iconName: live ? 'micOn' : 'mic',
        label: live ? (k.settings.mode === 'toggle' ? t('stop') : t('recording')) : k.settings.label || t('dictate'),
        bg: live ? C.redDark : C.bg,
        iconColor: live ? C.fg : C.accent,
        border: live ? C.red : null,
      }),
    );
  }

  // --- sending ---------------------------------------------------------------

  arm(context, takeMs) {
    const k = this.keys.get(context);
    if (!k) return;
    this.disarm(context);
    const mode = k.settings.sendMode;
    if (mode !== 'tap' && mode !== 'auto') return;
    if (takeMs < MIN_TAKE_FOR_SEND_MS) return;
    if (mode === 'tap') {
      const timer = setTimeout(() => this.disarm(context, true), SEND_WINDOW_MS);
      k.state.armed = { kind: 'tap', timer };
    } else {
      const delay = clampDelay(k.settings.autoSendDelay);
      const at = Date.now() + delay * 1000;
      const ticker = setInterval(() => this.render(context), 1000);
      const timer = setTimeout(() => {
        this.disarm(context);
        this.send(context);
      }, delay * 1000);
      k.state.armed = { kind: 'auto', at, timer, ticker };
    }
    this.render(context);
  }

  disarm(context, rerender = false) {
    const k = this.keys.get(context);
    if (!k || !k.state.armed) return;
    clearTimeout(k.state.armed.timer);
    clearInterval(k.state.armed.ticker);
    k.state.armed = null;
    if (rerender) this.render(context);
  }

  async send(context) {
    try {
      await this.input.focusApp();
      await this.input.tap('Enter');
      this.sd.showOk(context);
    } catch (e) {
      this.fail(context, e);
    }
    this.render(context);
  }

  /** Short tap on an armed key: send (tap mode) or cancel (auto mode). */
  async onArmedTap(context) {
    const k = this.keys.get(context);
    if (!k || !k.state.armed) return;
    const kind = k.state.armed.kind;
    this.disarm(context);
    if (kind === 'tap') return this.send(context);
    this.flash(context, { iconName: 'cross', label: t('notSent'), bg: C.bg, ms: 1200 });
  }

  // --- key events -------------------------------------------------------------

  async onKeyDown(ev) {
    const k = this.key(ev.context);
    const s = k.settings;
    if (s.mode === 'toggle') return this.toggle(ev.context);

    k.state.keyIsDown = true;
    k.state.pressedAt = Date.now();
    if (k.state.armed) {
      // Tap or hold? Decide after TAP_MS; keyUp handles the tap.
      k.state.pendingTap = true;
      await sleep(TAP_MS);
      if (!k.state.keyIsDown || !k.state.pendingTap) return;
      k.state.pendingTap = false;
      this.disarm(ev.context); // holding = dictate more, no send
    }

    // Push-to-talk.
    k.state.chain = (async () => {
      await this.input.focusApp();
      // Even when the key was already released meanwhile, press and hold for
      // MIN_HOLD_MS: an empty push-to-talk take transcribes nothing.
      await this.input.down(s.startShortcut);
      k.state.holding = true;
      k.state.heldChord = s.startShortcut;
      k.state.downAt = Date.now();
      k.state.safety = setTimeout(() => this.release(ev.context).catch(() => {}), MAX_HOLD_MS);
      this.render(ev.context);
    })();
    try {
      await k.state.chain;
    } catch (e) {
      k.state.holding = false;
      this.fail(ev.context, e);
    }
  }

  async onKeyUp(ev) {
    const k = this.key(ev.context);
    if (k.settings.mode === 'toggle') return;
    k.state.keyIsDown = false;
    if (k.state.pendingTap) {
      k.state.pendingTap = false;
      return this.onArmedTap(ev.context);
    }
    try {
      await k.state.chain;
    } catch {
      /* already reported */
    }
    const takeMs = Date.now() - (k.state.pressedAt || Date.now());
    const released = await this.release(ev.context);
    if (released) this.arm(ev.context, takeMs);
  }

  /** Releases the held chord. Resolves true when a take was actually ended. */
  async release(context) {
    const k = this.keys.get(context);
    if (!k || !k.state.holding) return false;
    const heldFor = Date.now() - k.state.downAt;
    if (heldFor < MIN_HOLD_MS) await sleep(MIN_HOLD_MS - heldFor);
    if (!k.state.holding) return false;
    k.state.holding = false;
    clearTimeout(k.state.safety);
    try {
      await this.input.up(k.state.heldChord);
    } catch (e) {
      log.warn('dictate: key release failed, releasing all', e.message);
      await this.input.releaseAll();
    }
    this.render(context);
    return true;
  }

  async toggle(context) {
    const k = this.key(context);
    const s = k.settings;
    if (k.state.armed) return this.onArmedTap(context);
    try {
      await this.input.focusApp();
      if (!k.state.recording) {
        await this.input.tap(s.startShortcut);
        k.state.recording = true;
        k.state.recordingSince = Date.now();
        clearTimeout(k.state.resetTimer);
        k.state.resetTimer = setTimeout(() => {
          k.state.recording = false;
          this.render(context);
        }, TOGGLE_RESET_MS);
        this.render(context);
      } else {
        await this.input.tap(s.stopShortcut);
        k.state.recording = false;
        clearTimeout(k.state.resetTimer);
        this.render(context);
        this.arm(context, Date.now() - (k.state.recordingSince || Date.now()));
      }
    } catch (e) {
      this.fail(context, e);
    }
  }

  async onDidReceiveSettings(ev) {
    this.disarm(ev.context);
    return super.onDidReceiveSettings(ev);
  }

  async onGone(context) {
    const k = this.keys.get(context);
    if (!k) return;
    clearTimeout(k.state.resetTimer);
    this.disarm(context);
    if (k.state.holding) {
      k.state.downAt = 0; // release right away
      await this.release(context);
    }
  }
}

function clampDelay(v) {
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) return 3;
  return Math.min(15, Math.max(1, n));
}

module.exports = { DictateAction };
