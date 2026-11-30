// TEMP diagnostic — à supprimer. Ne renvoie AUCUN secret.
exports.handler = async () => {
  const H = { 'Content-Type': 'application/json' };
  try {
    const blobs = require('@netlify/blobs');
    const getStore = blobs.getStore || blobs.default;
    const s = getStore({ name: 'coulidiati-center', consistency: 'strong' });
    let write = 'skip', read = null, readerr = null;
    try { await s.set('ping', '1'); write = 'ok'; } catch (e) { write = 'ERR ' + (e && e.message); }
    try { read = await s.get('ping', { type: 'text' }); } catch (e) { readerr = String(e && e.message); }
    return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, blobsVersion: require('@netlify/blobs/package.json').version, write, read, readerr, keys: Object.keys(blobs) }) };
  } catch (e) {
    return { statusCode: 200, headers: H, body: JSON.stringify({ ok: false, name: e && e.name, message: e && e.message, stack: String(e && e.stack).slice(0, 800) }) };
  }
};
