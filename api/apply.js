// Public endpoint used by careers.html
//   { action:'start',  files:[{kind,name,size}] } -> private upload links + ticket
//   { action:'submit', ticket, form }             -> saves the application
// Files go straight from the browser to private storage, so big portfolios work.
const crypto = require('crypto');
const C = require('../lib/careers');

const MAX_PER_HOUR = 5;
const txt = function (v, n) { return String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n); };

function ipHash(req) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return crypto.createHmac('sha256', C.env().key).update(ip).digest('hex').slice(0, 32);
}
async function tooMany(hash) {
  const since = new Date(Date.now() - 3600000).toISOString();
  const rows = await C.supa('GET', '/rest/v1/' + C.TABLE + '?select=id&ip_hash=eq.' + hash +
    '&created_at=gt.' + encodeURIComponent(since) + '&limit=' + MAX_PER_HOUR);
  return rows.length >= MAX_PER_HOUR;
}

async function start(req, res, b) {
  const files = Array.isArray(b.files) ? b.files : [];
  const cvs = files.filter(function (f) { return f && f.kind === 'cv'; });
  if (cvs.length !== 1 || files.length > 1 + C.LIMITS.portfolioFiles) return res.status(400).json({ error: 'bad_files' });
  for (const f of files) {
    if (!f || (f.kind !== 'cv' && f.kind !== 'portfolio')) return res.status(400).json({ error: 'bad_files' });
    if (C.EXT[f.kind].indexOf(C.extOf(f.name)) < 0) return res.status(400).json({ error: 'bad_type' });
    if (!(f.size > 0) || f.size > C.LIMITS[f.kind]) return res.status(400).json({ error: 'too_big' });
  }
  if (await tooMany(ipHash(req))) return res.status(429).json({ error: 'too_many' });

  const id = crypto.randomUUID();
  const list = files.map(function (f, i) {
    return { kind: f.kind, name: txt(f.name, 150), size: Number(f.size), path: id + '/' + i + '-' + f.kind + '.' + C.extOf(f.name) };
  });
  const uploads = [];
  for (const f of list) {
    const r = await C.supa('POST', '/storage/v1/object/upload/sign/' + C.BUCKET + '/' + f.path, {});
    uploads.push(C.env().url + '/storage/v1' + r.url);
  }
  return res.status(200).json({ ticket: C.sign({ id: id, files: list, exp: Date.now() + 3 * 3600000 }), uploads: uploads });
}

async function submit(req, res, b) {
  const t = C.verify(b.ticket);
  if (!t) return res.status(400).json({ error: 'expired' });
  const f = b.form || {};

  const row = {
    id: t.id,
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

  // Make sure every file really arrived.
  const stored = await C.supa('POST', '/storage/v1/object/list/' + C.BUCKET, { prefix: t.id, limit: 50, offset: 0 });
  const names = stored.map(function (o) { return t.id + '/' + o.name; });
  if (!t.files.every(function (x) { return names.indexOf(x.path) > -1; })) return res.status(400).json({ error: 'upload_missing' });
  row.files = t.files;

  row.ip_hash = ipHash(req);
  if (await tooMany(row.ip_hash)) return res.status(429).json({ error: 'too_many' });

  // The same ticket sent twice (double click, bad connection) is saved once.
  await C.supa('POST', '/rest/v1/' + C.TABLE + '?on_conflict=id', row, { Prefer: 'resolution=ignore-duplicates,return=minimal' });
  return res.status(200).json({ ok: true, ref: t.id.slice(0, 8).toUpperCase() });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!C.env()) return res.status(500).json({ error: 'not_configured' });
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
