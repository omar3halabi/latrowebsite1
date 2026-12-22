// Public endpoint used by careers.html
//   { action:'start',  files:[{kind,name,size}] } -> private upload links + ticket
//   { action:'submit', ticket, form }             -> saves the application
// Files go straight from the browser to private storage, so big portfolios work.
const crypto = require('crypto');
const C = require('../lib/careers');

const txt = function (v, n) { return String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n); };

// Light brake on repeated requests from one address (kept in memory, per server instance).
const seen = new Map();
function tooMany(req) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const now = Date.now(), hits = (seen.get(ip) || []).filter(function (t) { return now - t < 3600000; });
  if (hits.length >= 10) return true;
  hits.push(now);
  if (seen.size > 5000) seen.clear();
  seen.set(ip, hits);
  return false;
}

async function start(req, res, b) {
  const files = Array.isArray(b.files) ? b.files : [];
  const cvs = files.filter(function (f) { return f && f.kind === 'cv'; });
  const photos = files.filter(function (f) { return f && f.kind === 'photo'; });
  if (cvs.length !== 1 || photos.length > 1 || files.length > 1 + photos.length + C.LIMITS.portfolioFiles) return res.status(400).json({ error: 'bad_files' });
  for (const f of files) {
    if (!f || ['photo', 'cv', 'portfolio'].indexOf(f.kind) < 0) return res.status(400).json({ error: 'bad_files' });
    if (C.EXT[f.kind].indexOf(C.extOf(f.name)) < 0) return res.status(400).json({ error: 'bad_type' });
    if (!(f.size > 0) || f.size > C.LIMITS[f.kind]) return res.status(400).json({ error: 'too_big' });
  }
  const size = files.reduce(function (n, f) { return n + Number(f.size); }, 0);
  if (size > C.LIMITS.total) return res.status(400).json({ error: 'too_big' });
  if (tooMany(req)) return res.status(429).json({ error: 'too_many' });

  // The free Vercel plan has 1 GB and locks the store when it is passed, so stop before that.
  const used = (await C.listAll('')).reduce(function (n, b) { return n + b.size; }, 0);
  if (used + size > C.LIMITS.store) return res.status(507).json({ error: 'full' });

  const id = crypto.randomUUID();
  const list = files.map(function (f, i) {
    return { kind: f.kind, name: txt(f.name, 150), size: Number(f.size), path: 'files/' + id + '/' + i + '-' + f.kind + '.' + C.extOf(f.name) };
  });
  const uploads = await Promise.all(list.map(function (f) { return C.signedUrl('put', f.path, 120, f.size); }));
  return res.status(200).json({ ticket: C.sign({ id: id, files: list, exp: Date.now() + 3 * 3600000 }), uploads: uploads });
}

async function submit(req, res, b) {
  const t = C.verify(b.ticket);
  if (!t) return res.status(400).json({ error: 'expired' });
  const f = b.form || {};

  const row = {
    id: t.id, created_at: new Date().toISOString(), status: 'new', notes: '',
    job_id: txt(f.jobId, 60), job_name: txt(f.jobName, 120),
    name: txt(f.name, 120), phone: txt(f.phone, 30), email: txt(f.email, 160), city: txt(f.city, 80),
    salary: Number(f.salary)
  };
  if (!row.job_id || !row.job_name || row.name.length < 2 || !row.city ||
      row.phone.replace(/\D/g, '').length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email) ||
      f.salary === '' || f.salary == null || !(row.salary >= 0 && row.salary < 1e9)) return res.status(400).json({ error: 'missing' });

  row.links = (Array.isArray(f.links) ? f.links : []).slice(0, C.LIMITS.links)
    .map(function (l) { return txt(l, 500); }).filter(function (l) { return /^https?:\/\/[^\s]+$/i.test(l); });
  row.answers = (Array.isArray(f.answers) ? f.answers : []).slice(0, 40).map(function (a) {
    return { q: txt(a && a.q, 300), a: txt(a && a.a, 4000) };
  }).filter(function (a) { return a.q && a.a; });

  // The same ticket sent twice (double click, bad connection) is saved once.
  if (!(await C.listAll('apps/' + t.id + '/')).length) {
    // Make sure every file really arrived.
    try { await Promise.all(t.files.map(function (x) { return C.blob().head(x.path); })); } catch (e) {
      if (e instanceof C.blob().BlobNotFoundError) return res.status(400).json({ error: 'upload_missing' });
      throw e;
    }
    row.files = t.files;
    await C.saveApp(row);
  }
  return res.status(200).json({ ok: true, ref: t.id.slice(0, 8).toUpperCase() });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!C.ready()) return res.status(500).json({ error: 'not_configured' });
  const b = C.readBody(req);
  if (b.website) return res.status(400).json({ error: 'bad_request' }); // hidden field that only bots fill
  try {
    if (b.action === 'start') return await start(req, res, b);
    if (b.action === 'submit') return await submit(req, res, b);
    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'server' });
  }
};
