// Public read-only client link. Anyone with the link can read the brief and post a reply.
// Nobody can edit the brief through this endpoint, and owner details are never returned.
const crypto = require('crypto');
const { getBriefStore } = require('../../lib/store');
const { json, parseBody, clean, readAll } = require('../../lib/http');

const MAX_REPLIES = 100;
const MAX_REPLY_CHARS = 1000;
const TOKEN_RE = /^[a-f0-9]{32}$/;

exports.handler = async (event) => {
  const store = getBriefStore();
  const t = clean((event.queryStringParameters || {}).t, 64);
  if (!TOKEN_RE.test(t)) return json(404, { error: 'This link is not valid.' });

  try {
    const rec = await store.get('s/' + t, { type: 'json' });
    if (!rec || rec.revoked) return json(404, { error: 'This link is no longer active.' });

    if (event.httpMethod === 'GET') {
      const replies = (await readAll(store, 'r/' + t + '/')).sort((a, b) => String(a.at).localeCompare(String(b.at)));
      return json(200, {
        name: rec.name,
        markdown: rec.markdown,
        updatedAt: rec.updatedAt || rec.createdAt,
        replies,
      });
    }

    if (event.httpMethod === 'POST') {
      const parsed = parseBody(event);
      if (parsed.error) return json(400, { error: parsed.error });
      const text = clean(parsed.value.text, MAX_REPLY_CHARS).trim();
      const name = clean(parsed.value.name, 60).trim();
      if (!text) return json(400, { error: 'Write a reply first.' });
      const existing = await store.list({ prefix: 'r/' + t + '/' });
      if (existing.blobs.length >= MAX_REPLIES) {
        return json(429, { error: 'This conversation has reached its limit. Contact the sender directly.' });
      }
      const at = new Date().toISOString();
      const id = at.replace(/[:.]/g, '-') + '-' + crypto.randomBytes(4).toString('hex');
      const reply = { name: name || 'Client', text, at };
      await store.setJSON('r/' + t + '/' + id, reply);
      return json(200, { ok: true, reply });
    }

    return json(405, { error: 'Method not allowed.' });
  } catch (e) {
    return json(500, { error: 'Something went wrong on the server. Try again.' });
  }
};
