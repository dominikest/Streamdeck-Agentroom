'use strict';

// Signed call to an AgentsRoom webhook trigger ("Any service (JSON)" with
// replay protection on, executor "Existing project agent").
// Signature: HMAC-SHA256(secret, "v1:<timestamp>:<delivery id>:<raw body>"),
// headers X-AgentsRoom-Signature: v1=<hex>, X-AgentsRoom-Timestamp, X-AgentsRoom-Delivery.

const crypto = require('node:crypto');

function validateWebhookUrl(url) {
  let u;
  try {
    u = new URL(String(url || '').trim());
  } catch {
    throw new Error('Webhook-URL ist ungültig');
  }
  if (u.protocol !== 'https:') throw new Error('Webhook-URL muss mit https:// beginnen');
  return u.toString();
}

async function sendPrompt({ url, secret, title, text }) {
  const target = validateWebhookUrl(url);
  if (!secret || typeof secret !== 'string') throw new Error('Signing secret fehlt');
  const body = JSON.stringify({ title: title || 'Stream Deck', body: String(text || ''), source: 'stream-deck', author: 'Stream Deck' });
  const ts = Math.floor(Date.now() / 1000).toString();
  const delivery = crypto.randomUUID();
  const sig = crypto.createHmac('sha256', secret).update(`v1:${ts}:${delivery}:${body}`).digest('hex');
  const res = await fetch(target, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-AgentsRoom-Signature': `v1=${sig}`,
      'X-AgentsRoom-Timestamp': ts,
      'X-AgentsRoom-Delivery': delivery,
    },
    body,
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 202 || res.status === 200) return { status: json.status || 'ok' };
  throw new Error(`Webhook antwortet ${res.status}${json && json.error ? ': ' + (json.error.message || json.error) : ''}`);
}

module.exports = { sendPrompt, validateWebhookUrl };
