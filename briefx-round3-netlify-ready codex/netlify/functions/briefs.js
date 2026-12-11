// Signed-in brief storage. Each user only ever reads and writes keys under their own prefix.
const crypto = require('crypto');
const { getBriefStore } = require('../../lib/store');
const { json, parseBody, clean, readAll } = require('../../lib/http');

const MAX_BRIEFS = 100;
const MAX_MARKDOWN = 200000;

function userIdOf(context) {
  const u = context && context.clientContext && context.clientContext.user;
  return u && u.sub ? String(u.sub) : null;
}

exports.handler = async (event, context) => {
  const uid = userIdOf(context);
  if (!uid) return json(401, { error: 'Sign in to use saved briefs.' });

  const q = event.queryStringParameters || {};
  const prefix = 'u/' + uid + '/b/';
  const method = event.httpMethod;

  try {
    const store = getBriefStore();
    if (method === 'GET' && q.replies) {
      const key = prefix + clean(q.replies, 40);
      const rec = await store.get(key, { type: 'json' });
      if (!rec || !rec.share) return json(200, { replies: [] });
      const replies = (await readAll(store, 'r/' + rec.share + '/')).sort((a, b) => String(a.at).localeCompare(String(b.at)));
      return json(200, { replies });
    }

    if (method === 'GET') {
      const briefs = (await readAll(store, prefix)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
      return json(200, { briefs });
    }

    if (method === 'PUT') {
      const parsed = parseBody(event);
      if (parsed.error) return json(400, { error: parsed.error });
      const body = parsed.value;
      const markdown = clean(body.markdown, MAX_MARKDOWN);
      const id = clean(body.id, 40) || crypto.randomBytes(8).toString('hex');
      const key = prefix + id;
      const existing = await store.get(key, { type: 'json' });
      if (!existing) {
        const count = (await store.list({ prefix })).blobs.length;
        if (count >= MAX_BRIEFS) return json(409, { error: 'You have reached the limit of saved briefs. Delete an old one first.' });
      }
      const rec = {
        id,
        name: clean(body.name, 120) || 'Untitled brief',
        at: new Date().toISOString(),
        text: clean(body.text, 20000),
        markdown,
        share: existing && existing.share ? existing.share : null,
      };
      await store.setJSON(key, rec);
      // An active client link shows the version the owner last saved.
      if (rec.share) {
        const sh = await store.get('s/' + rec.share, { type: 'json' });
        if (sh) {
          sh.name = rec.name;
          sh.markdown = rec.markdown;
          sh.updatedAt = rec.at;
          await store.setJSON('s/' + rec.share, sh);
        }
      }
      return json(200, { brief: rec });
    }

    if (method === 'POST' && q.share) {
      const key = prefix + clean(q.share, 40);
      const rec = await store.get(key, { type: 'json' });
      if (!rec) return json(404, { error: 'Brief not found.' });
      if (!rec.share) {
        rec.share = crypto.randomBytes(16).toString('hex');
        const now = new Date().toISOString();
        await store.setJSON('s/' + rec.share, {
          owner: uid,
          briefId: rec.id,
          name: rec.name,
          markdown: rec.markdown,
          createdAt: now,
          updatedAt: rec.at,
          revoked: false,
        });
        await store.setJSON(key, rec);
      }
      return json(200, { token: rec.share });
    }

    if (method === 'DELETE' && q.share) {
      const key = prefix + clean(q.share, 40);
      const rec = await store.get(key, { type: 'json' });
      if (rec && rec.share) {
        await store.delete('s/' + rec.share);
        const { blobs } = await store.list({ prefix: 'r/' + rec.share + '/' });
        for (const b of blobs || []) await store.delete(b.key);
        rec.share = null;
        await store.setJSON(key, rec);
      }
      return json(200, { ok: true });
    }

    if (method === 'DELETE' && q.id) {
      const key = prefix + clean(q.id, 40);
      const rec = await store.get(key, { type: 'json' });
      if (rec && rec.share) {
        await store.delete('s/' + rec.share);
        const { blobs } = await store.list({ prefix: 'r/' + rec.share + '/' });
        for (const b of blobs || []) await store.delete(b.key);
      }
      await store.delete(key);
      return json(200, { ok: true });
    }

    return json(405, { error: 'Method not allowed.' });
  } catch (e) {
    console.error('[briefs] request failed', { method, message: e && e.message });
    return json(500, { error: 'Something went wrong on the server. Try again.' });
  }
};
