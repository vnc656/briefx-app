// Storage for briefX. In production this uses Netlify Blobs; tests can inject an in-memory store.
let override = null;

function getBriefStore() {
  if (override) return override;
  const { getStore } = require('@netlify/blobs');
  return getStore('briefx');
}

function setStoreForTests(store) {
  override = store;
}

module.exports = { getBriefStore, setStoreForTests };
