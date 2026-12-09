'use strict';

// Keys that only press an AgentsRoom shortcut:
//  - Screenshot: region capture into the focused agent (global shortcut).
//  - Voice Mode: push-to-talk of an open Voice Mode panel (global shortcut).
//  - Shortcut  : any AgentsRoom shortcut (presets or your own), window first.

const { BaseAction } = require('./base');
const { actionKey, C } = require('../lib/render');
const { isValidChord } = require('../lib/keys');
const { t } = require('../lib/i18n');

class ShortcutAction extends BaseAction {
  /** @returns {{chord: string, focus: boolean, label: string, icon: string}} */
  resolve(s) {
    return { chord: s.shortcut, focus: !!s.focus, label: s.label, icon: 'keyboard' };
  }

  render(context) {
    const k = this.key(context);
    if (k.state.flashTimer) return;
    const r = this.resolve(k.settings);
    const ok = isValidChord(r.chord);
    this.setImage(context, actionKey({ iconName: r.icon, label: ok ? r.label : t('shortcutMissing'), iconColor: ok ? C.accent : C.dim, fg: ok ? C.fg : C.dim }));
  }

  async onKeyDown(ev) {
    const r = this.resolve(this.key(ev.context).settings);
    try {
      if (r.focus) await this.input.focusApp();
      await this.input.tap(r.chord);
    } catch (e) {
      this.fail(ev.context, e);
    }
  }
}

class ScreenshotAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.screenshot';
  }
  get defaults() {
    return { shortcut: 'Ctrl+Alt+Shift+P', label: '' };
  }
  resolve(s) {
    // Global shortcut in AgentsRoom: no need to bring the window forward, the
    // capture goes to the focused agent of the current project.
    return { chord: s.shortcut, focus: false, label: s.label || t('screenshot'), icon: 'capture' };
  }
}

class VoiceAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.voice';
  }
  get defaults() {
    return { shortcut: 'Alt+Shift+V', label: '' };
  }
  resolve(s) {
    // System-wide while Voice Mode is open: works without switching windows.
    return { chord: s.shortcut, focus: false, label: s.label || t('voice'), icon: 'wave' };
  }
}

class SendAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.send';
  }
  get defaults() {
    return { shortcut: 'Enter', label: '' };
  }
  resolve(s) {
    // Enter in the focused agent's composer sends the draft (dictated or typed).
    return { chord: s.shortcut || 'Enter', focus: true, label: s.label || t('send'), icon: 'enter' };
  }
  async onKeyDown(ev) {
    await super.onKeyDown(ev);
    if (!this.key(ev.context).state.flashTimer) this.sd.showOk(ev.context);
  }
}

const PRESETS = {
  palette: { chord: 'Ctrl+K', icon: 'search' },
  openspace: { chord: 'Ctrl+Shift+O', icon: 'agent' },
  sidebar: { chord: 'Ctrl+B', icon: 'folder' },
  newproject: { chord: 'Ctrl+N', icon: 'folder' },
  escape: { chord: 'Esc', icon: 'cross' },
};

class HotkeyAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.hotkey';
  }
  get defaults() {
    return { preset: 'palette', shortcut: 'Ctrl+K', focus: true, label: '' };
  }
  resolve(s) {
    const p = PRESETS[s.preset];
    if (p) return { chord: p.chord, focus: s.focus !== false, label: s.label || t('preset.' + s.preset), icon: p.icon };
    return { chord: s.shortcut, focus: s.focus !== false, label: s.label || s.shortcut || t('shortcut'), icon: 'keyboard' };
  }
}

module.exports = { ScreenshotAction, VoiceAction, HotkeyAction, SendAction, PRESETS };
