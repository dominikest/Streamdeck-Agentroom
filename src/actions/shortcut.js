'use strict';

// Keys that only press an AgentsRoom shortcut:
//  - Screenshot: region capture into the focused agent (global shortcut).
//  - Voice Mode: push-to-talk of an open Voice Mode panel (global shortcut).
//  - Shortcut  : any AgentsRoom shortcut (presets or your own), window first.

const { BaseAction } = require('./base');
const { actionKey, C } = require('../lib/render');
const { isValidChord } = require('../lib/keys');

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
    this.setImage(context, actionKey({ iconName: r.icon, label: ok ? r.label : 'Kürzel?', iconColor: ok ? C.accent : C.dim, fg: ok ? C.fg : C.dim }));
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
    return { shortcut: 'Ctrl+Alt+Shift+P', label: 'Screenshot' };
  }
  resolve(s) {
    // Global shortcut in AgentsRoom: no need to bring the window forward, the
    // capture goes to the focused agent of the current project.
    return { chord: s.shortcut, focus: false, label: s.label || 'Screenshot', icon: 'capture' };
  }
}

class VoiceAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.voice';
  }
  get defaults() {
    return { shortcut: 'Alt+Shift+V', label: 'Voice' };
  }
  resolve(s) {
    // System-wide while Voice Mode is open: works without switching windows.
    return { chord: s.shortcut, focus: false, label: s.label || 'Voice', icon: 'wave' };
  }
}

class SendAction extends ShortcutAction {
  get uuid() {
    return 'io.github.dominikest.agentsroom-deck.send';
  }
  get defaults() {
    return { shortcut: 'Enter', label: 'Senden' };
  }
  resolve(s) {
    // Enter in the focused agent's composer sends the draft (dictated or typed).
    return { chord: s.shortcut || 'Enter', focus: true, label: s.label || 'Senden', icon: 'enter' };
  }
  async onKeyDown(ev) {
    await super.onKeyDown(ev);
    if (!this.key(ev.context).state.flashTimer) this.sd.showOk(ev.context);
  }
}

const PRESETS = {
  palette: { chord: 'Ctrl+K', label: 'Suche', icon: 'search' },
  openspace: { chord: 'Ctrl+Shift+O', label: 'Open Space', icon: 'agent' },
  sidebar: { chord: 'Ctrl+B', label: 'Seitenleiste', icon: 'folder' },
  newproject: { chord: 'Ctrl+N', label: 'Neues Projekt', icon: 'folder' },
  escape: { chord: 'Esc', label: 'Esc', icon: 'cross' },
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
    if (p) return { chord: p.chord, focus: s.focus !== false, label: s.label || p.label, icon: p.icon };
    return { chord: s.shortcut, focus: s.focus !== false, label: s.label || s.shortcut || 'Kürzel', icon: 'keyboard' };
  }
}

module.exports = { ScreenshotAction, VoiceAction, HotkeyAction, SendAction, PRESETS };
