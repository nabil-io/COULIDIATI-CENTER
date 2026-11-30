// TEMP diagnostic — à supprimer. Ne renvoie AUCUN secret (clés seules).
exports.handler = async () => {
  const H = { 'Content-Type': 'application/json' };
  const envKeys = Object.keys(process.env).filter((k) => /BLOB|SITE|NETLIFY|TOKEN|AUTH|CONTEXT/i.test(k)).sort();
  let blobTest = null;
  try {
    const store = require('./store');
    const s = store.store();
    await s.set('ping', '1');
    blobTest = { write: 'ok', read: await s.get('ping', { type: 'text' }) };
  } catch (e) {
    blobTest = { error: e && e.name, message: e && e.message };
  }
  return { statusCode: 200, headers: H, body: JSON.stringify({ envKeys, blobTest, siteID: process.env.SITE_ID || null }) };
};
