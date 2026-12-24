// Dashboard only: read, update and delete job applications.
// The dashboard proves it is logged in with the token it got from /api/login.
const C = require('../lib/careers');
const STATUS = ['new', 'review', 'interview', 'accepted', 'rejected'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The fixed interview place and interviewer, filled in for every new interview.
const SETTINGS = '_settings';

function interview(v) {
  const s = function (x, n) { return String(x == null ? '' : x).trim().slice(0, n); };
  const o = { date: s(v.date, 10), time: s(v.time, 5), address: s(v.address, 300), link: s(v.link, 500), person: s(v.person, 120), message: s(v.message, 3000) };
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(o.date) && /^\d{2}:\d{2}$/.test(o.time) && o.person && (o.address || o.link) && (!o.link || /^https?:\/\/\S+$/i.test(o.link));
  return ok ? o : null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const secret = process.env.GITHUB_TOKEN;
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!secret || !given || !C.same(given, secret)) return res.status(401).json({ error: 'unauthorized' });
  if (!C.ready()) return res.status(500).json({ error: 'not_configured' });

  try {
    if (req.method === 'GET') {
      const map = await C.versions(), items = [];
      const saved = map[SETTINGS] ? await C.readJSON(map[SETTINGS][map[SETTINGS].length - 1]) : null;
      const ids = Object.keys(map).filter(function (id) { return id !== SETTINGS; });
      for (let i = 0; i < ids.length; i += 15) {
        const part = await Promise.all(ids.slice(i, i + 15).map(function (id) { return C.readJSON(map[id][map[id].length - 1]); }));
        part.forEach(function (a) { if (a) items.push(a); });
      }
      items.sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
      return res.status(200).json({ items: items, place: saved && saved.place || null });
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
      if (b.confirm) { // receipt message opened in WhatsApp: a new application moves to review
        if (app.status === 'new') app.status = 'review';
        app.confirmed_at = new Date().toISOString();
      }
      if (b.notes !== undefined) app.notes = String(b.notes).slice(0, 5000);
      if (b.interview !== undefined) {
        const v = interview(b.interview || {});
        if (!v) return res.status(400).json({ error: 'bad_interview' });
        app.interview = v;
      }
      await C.saveApp(app);
      await C.blob().del(paths);
      if (b.pin && app.interview) {
        const v = app.interview, old = (await C.versions('apps/' + SETTINGS + '/'))[SETTINGS] || [];
        await C.saveApp({ id: SETTINGS, place: { address: v.address, link: v.link, person: v.person } });
        if (old.length) await C.blob().del(old);
      }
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
      await C.blob().del(paths.concat('track/' + b.id + '.json'));
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'server' });
  }
};
