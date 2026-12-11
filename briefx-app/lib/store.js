// Storage for briefX. Uses Supabase (Postgres over its REST API) instead of Netlify Blobs.
// Needs two environment variables on the server only:
//   SUPABASE_URL          e.g. https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  the service_role key (secret, never sent to the browser)
// Tests can inject an in-memory store with setStoreForTests.
let override = null;

function config() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_KEY || '';
  if (!url || !key) throw new Error('Storage is not configured: SUPABASE_URL and SUPABASE_SERVICE_KEY must be set.');
  return { url, key };
}

// Escape LIKE wildcards so a prefix matches literally.
function likeEscape(s) {
  return String(s).replace(/[\\%_]/g, c => '\\' + c);
}

async function call(method, path, body, extraHeaders) {
  const { url, key } = config();
  const headers = Object.assign({
    apikey: key,
    authorization: 'Bearer ' + key,
    'content-type': 'application/json',
  }, extraHeaders || {});
  const r = await fetch(url + '/rest/v1/' + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) {
    // Logged to the Netlify function log so the real cause is visible. The key is never included.
    const detail = await r.text().catch(() => '');
    console.error('Supabase ' + method + ' ' + path.split('?')[0] + ' failed: ' + r.status + ' ' + detail.slice(0, 300));
    throw new Error('Storage request failed (' + r.status + ')');
  }
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

function supabaseStore() {
  const table = 'briefx_kv';
  return {
    async get(key, opts) {
      const rows = await call('GET', table + '?key=eq.' + encodeURIComponent(key) + '&select=value', undefined);
      if (!rows || rows.length === 0) return null;
      const value = rows[0].value;
      // Values are stored as JSON; return the same shape as Netlify Blobs with type 'json'.
      return opts && opts.type === 'json' ? value : JSON.stringify(value);
    },
    async setJSON(key, value) {
      await call('POST', table + '?on_conflict=key', [{ key, value }],
        { prefer: 'resolution=merge-duplicates,return=minimal' });
    },
    async delete(key) {
      await call('DELETE', table + '?key=eq.' + encodeURIComponent(key), undefined, { prefer: 'return=minimal' });
    },
    async list({ prefix = '' } = {}) {
      const rows = await call('GET',
        table + '?key=like.' + encodeURIComponent(likeEscape(prefix) + '%') + '&select=key&order=key', undefined);
      return { blobs: (rows || []).map(r => ({ key: r.key })), directories: [] };
    },
  };
}

function getBriefStore() {
  if (override) return override;
  return supabaseStore();
}

function setStoreForTests(store) {
  override = store;
}

module.exports = { getBriefStore, setStoreForTests };
