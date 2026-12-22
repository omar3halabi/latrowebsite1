// Dashboard only: read, update and delete job applications.
// The dashboard proves it is logged in with the token it got from /api/login.
const C = require('../lib/careers');
const STATUS = ['new', 'review', 'interview', 'accepted', 'rejected'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const secret = process.env.GITHUB_TOKEN;
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!secret || !given || !C.same(given, secret)) return res.status(401).json({ error: 'unauthorized' });
  if (!C.ready()) return res.status(500).json({ error: 'not_configured' });

  try {
    if (req.method === 'GET') {
      const map = await C.versions(), ids = Object.keys(map), items = [];
      for (let i = 0; i < ids.length; i += 15) {
        const part = await Promise.all(ids.slice(i, i + 15).map(function (id) { return C.readJSON(map[id][map[id].length - 1]); }));
        part.forEach(function (a) { if (a) items.push(a); });
      }
      items.sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
      return res.status(200).json({ items: items });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

    const b = C.readBody(req);
    if (!UUID.test(String(b.id || ''))) return res.status(400).json({ error: 'bad_id' });
    const paths = (await C.versions('apps/' + b.id + '/'))[b.id] || [];
    const app = paths.length ? await C.readJSON(paths[paths.length - 1]) : null;
    if (!app) return res.status(404).json({ error: 'not_found' });
    const files = app.files || [];

    if (b.action === 'update') {
      if (b.status !== undefined) {
        if (STATUS.indexOf(b.status) < 0) return res.status(400).json({ error: 'bad_status' });
        app.status = b.status;
      }
      if (b.notes !== undefined) app.notes = String(b.notes).slice(0, 5000);
      await C.saveApp(app);
      await C.blob().del(paths);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'file') {
      const f = files[b.index];
      if (!f) return res.status(404).json({ error: 'not_found' });
      let url = await C.signedUrl('get', f.path, 10);
      if (b.download) url += (url.indexOf('?') < 0 ? '?' : '&') + 'download=1';
      return res.status(200).json({ url: url });
    }
    if (b.action === 'delete') {
      if (files.length) await C.blob().del(files.map(function (f) { return f.path; }));
      await C.blob().del(paths);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'server' });
  }
};
