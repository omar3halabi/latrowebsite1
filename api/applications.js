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
  if (!C.env()) return res.status(500).json({ error: 'not_configured' });

  try {
    if (req.method === 'GET') {
      let all = [];
      for (let from = 0; from < 10000; from += 1000) {
        const rows = await C.supa('GET', '/rest/v1/' + C.TABLE +
          '?select=id,created_at,status,job_id,job_name,name,phone,email,city,salary,links,files,answers,notes' +
          '&order=created_at.desc,id&limit=1000&offset=' + from);
        all = all.concat(rows);
        if (rows.length < 1000) break;
      }
      return res.status(200).json({ items: all });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

    const b = C.readBody(req);
    if (!UUID.test(String(b.id || ''))) return res.status(400).json({ error: 'bad_id' });
    const where = '/rest/v1/' + C.TABLE + '?id=eq.' + b.id;

    if (b.action === 'update') {
      const patch = {};
      if (b.status !== undefined) {
        if (STATUS.indexOf(b.status) < 0) return res.status(400).json({ error: 'bad_status' });
        patch.status = b.status;
      }
      if (b.notes !== undefined) patch.notes = String(b.notes).slice(0, 5000);
      if (!Object.keys(patch).length) return res.status(400).json({ error: 'bad_request' });
      await C.supa('PATCH', where, patch, { Prefer: 'return=minimal' });
      return res.status(200).json({ ok: true });
    }

    const rows = await C.supa('GET', where + '&select=files');
    if (!rows.length) return res.status(404).json({ error: 'not_found' });
    const files = rows[0].files || [];

    if (b.action === 'file') {
      const f = files[b.index];
      if (!f) return res.status(404).json({ error: 'not_found' });
      const r = await C.supa('POST', '/storage/v1/object/sign/' + C.BUCKET + '/' + f.path, { expiresIn: 600 });
      let url = C.env().url + '/storage/v1' + r.signedURL;
      if (b.download) url += '&download=' + encodeURIComponent(f.name);
      return res.status(200).json({ url: url });
    }
    if (b.action === 'delete') {
      if (files.length) await C.supa('DELETE', '/storage/v1/object/' + C.BUCKET, { prefixes: files.map(function (f) { return f.path; }) });
      await C.supa('DELETE', where, undefined, { Prefer: 'return=minimal' });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'server' });
  }
};
