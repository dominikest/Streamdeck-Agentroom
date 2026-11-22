'use strict';

// Key images as SVG (144x144, the @2x key size), handed to Stream Deck as a
// base64 data URI so agent names with "#" or "%" can never break the URI.

const C = {
  bg: 'rgb(28,29,33)',
  fg: 'rgb(236,236,240)',
  dim: 'rgb(150,152,160)',
  red: 'rgb(214,52,52)',
  redDark: 'rgb(120,24,24)',
  green: 'rgb(36,150,90)',
  greenDark: 'rgb(20,70,44)',
  blue: 'rgb(48,118,214)',
  blueDark: 'rgb(22,52,100)',
  amber: 'rgb(226,150,30)',
  amberDark: 'rgb(96,62,10)',
  grey: 'rgb(70,72,80)',
  accent: 'rgb(255,153,102)', // AgentsRoom-like peach accent
};

// 24x24 stroke icons, drawn for this plugin.
const ICONS = {
  mic: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21.5"/><path d="M8.5 21.5h7"/>',
  micOn: '<rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21.5"/><path d="M8.5 21.5h7"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  checkAll: '<path d="M2.5 12.5l4.5 4.5 9-10"/><path d="M12 16.5l1 1 9-10"/>',
  cross: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  agent: '<rect x="4.5" y="7" width="15" height="12" rx="3"/><path d="M12 7V3.5"/><circle cx="12" cy="3" r="0.8" fill="currentColor"/><circle cx="9.3" cy="12.5" r="1.3" fill="currentColor"/><circle cx="14.7" cy="12.5" r="1.3" fill="currentColor"/><path d="M9.5 16h5"/>',
  folder: '<path d="M3 6.5a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5h8.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/>',
  capture: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8"/><path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="3.2"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M6 14h1M17 14h1M9.5 14h5"/>',
  send: '<path d="M3.5 11.5L20.5 4l-6.5 16.5-3-6.5z"/><path d="M11 14l9.5-10"/>',
  wave: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  enter: '<path d="M19.5 4.5v7.5a3 3 0 0 1-3 3H5"/><path d="M9.5 10.5L5 15l4.5 4.5"/>',
  off: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
};

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Splits a label into at most two lines of ~maxChars, ellipsis on overflow.
function wrap(text, maxChars = 11) {
  // An explicit "\n" forces the line break (e.g. "Senden\nin 3 s").
  if (String(text).includes('\n')) {
    return String(text)
      .split('\n')
      .slice(0, 2)
      .map((l) => (l.length > maxChars ? l.slice(0, maxChars - 1) + '…' : l));
  }
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  const out = lines.slice(0, 2).map((l) => (l.length > maxChars ? l.slice(0, maxChars - 1) + '…' : l));
  if (lines.length > 2) out[1] = out[1].slice(0, maxChars - 1) + '…';
  return out;
}

function icon(name, x, y, size, color) {
  // Qt's SVG renderer (Stream Deck) is SVG Tiny: resolve currentColor ourselves.
  const body = (ICONS[name] || ICONS.keyboard).replace(/currentColor/g, color);
  const s = size / 24;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

function labelText(lines, color, startY = 112, size = 21) {
  const lh = size + 3;
  const y0 = lines.length > 1 ? startY - lh / 2 : startY;
  return lines
    .map(
      (l, i) =>
        `<text x="72" y="${y0 + i * lh}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="600" fill="${color}">${esc(l)}</text>`,
    )
    .join('');
}

function toDataUri(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
}

function frame(bg, inner, border) {
  const ring = border ? `<rect x="3" y="3" width="138" height="138" rx="18" fill="none" stroke="${border}" stroke-width="6"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="${bg}"/>${ring}${inner}</svg>`;
}

/** Plain action key: icon on top, label at the bottom. */
function actionKey({ iconName, label, bg = C.bg, fg = C.fg, iconColor = C.accent, border = null }) {
  const lines = wrap(label);
  const iconY = lines.length > 1 ? 14 : 20;
  return toDataUri(frame(bg, icon(iconName, 40, iconY, 64, iconColor) + labelText(lines, fg, lines.length > 1 ? 118 : 122), border));
}

/** Counter key (waiting agents): big number, caption, small secondary line. */
function counterKey({ count, caption, secondary, bg, fg = C.fg, iconName = 'bell' }) {
  const big = `<text x="72" y="88" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="64" font-weight="700" fill="${fg}">${esc(count)}</text>`;
  const small = icon(iconName, 8, 8, 26, fg);
  const cap = `<text x="72" y="114" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="600" fill="${fg}">${esc(caption)}</text>`;
  const sec = secondary
    ? `<text x="72" y="136" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" fill="${fg}" fill-opacity="0.75">${esc(secondary)}</text>`
    : '';
  return toDataUri(frame(bg, small + big + cap + sec));
}

/** Status key (one agent / one project): name + coloured status band. */
function statusKey({ name, status, bg, band, iconName = 'agent', badge = null }) {
  const lines = wrap(name, 10);
  const ic = icon(iconName, 50, 10, 44, C.fg);
  const title = labelText(lines, C.fg, lines.length > 1 ? 82 : 86, 20);
  const bar = `<rect x="0" y="110" width="144" height="34" fill="${band}"/><text x="72" y="134" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="${C.fg}">${esc(status)}</text>`;
  const b = badge
    ? `<circle cx="120" cy="24" r="18" fill="${C.red}"/><text x="120" y="31" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${C.fg}">${esc(badge)}</text>`
    : '';
  return toDataUri(frame(bg, ic + title + bar + b));
}

const AGENT_STATUS = {
  idle: { label: 'bereit', bg: C.greenDark, band: C.green },
  busy: { label: 'arbeitet', bg: C.blueDark, band: C.blue },
  starting: { label: 'startet', bg: C.blueDark, band: C.blue },
  waiting_input: { label: 'WARTET', bg: C.redDark, band: C.red },
  blocked: { label: 'blockiert', bg: C.amberDark, band: C.amber },
  rate_limited: { label: 'Limit', bg: C.amberDark, band: C.amber },
  degraded: { label: 'gestört', bg: C.amberDark, band: C.amber },
  failed: { label: 'Fehler', bg: C.amberDark, band: C.amber },
  offline: { label: 'offline', bg: C.bg, band: C.grey },
};

function agentStatusStyle(status) {
  return AGENT_STATUS[status] || { label: status ? String(status) : '?', bg: C.bg, band: C.grey };
}

module.exports = { C, ICONS, actionKey, counterKey, statusKey, agentStatusStyle, wrap };
