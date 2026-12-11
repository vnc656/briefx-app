const MAX_BODY = 250000; // characters accepted per request body

function json(statusCode, obj) {
  return {
    statusCode,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    body: JSON.stringify(obj),
  };
}

function parseBody(event) {
  const raw = event.body || '';
  if (raw.length > MAX_BODY) return { error: 'The request is too large.' };
  try {
    return { value: JSON.parse(raw || '{}') };
  } catch (e) {
    return { error: 'The request could not be read.' };
  }
}

function clean(s, max) {
  return String(s == null ? '' : s).slice(0, max);
}

// Lists all blobs under a prefix and returns their parsed JSON values.
async function readAll(store, prefix) {
  const { blobs } = await store.list({ prefix });
  const out = [];
  for (const b of blobs || []) {
    const v = await store.get(b.key, { type: 'json' });
    if (v) out.push(v);
  }
  return out;
}

module.exports = { json, parseBody, clean, readAll, MAX_BODY };
