// Shared helpers for the careers API.
// Applications and files live in a PRIVATE Vercel Blob store connected to this project
// (Vercel > project > Storage). Vercel supplies the access by itself, so there is no key to copy.
//   apps/<id>/<version>.json   the application, a new version on every status or note change
//   track/<id>.json           the few fields the applicant sees in track.html
//   files/<id>/<n>-<kind>.ext  the photo, CV and portfolio files
const crypto = require('crypto');

const MB = 1048576;
const LIMITS = { photo: 10 * MB, cv: 10 * MB, portfolio: 25 * MB, total: 60 * MB, portfolioFiles: 8, links: 8, store: 900 * MB };
const EXT = {
  photo: ['jpg', 'jpeg', 'png', 'webp'],
  cv: ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'],
  portfolio: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'webm', 'zip', 'rar', 'ppt', 'pptx', 'doc', 'docx', 'psd', 'ai']
};

function blob() { return require('@vercel/blob'); }
function ready() { return !!((process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) && process.env.GITHUB_TOKEN); }

async function listAll(prefix) {
  let out = [], cursor;
  do {
    const r = await blob().list({ prefix: prefix, cursor: cursor, limit: 1000 });
    out = out.concat(r.blobs); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
async function readJSON(path) {
  const r = await blob().get(path, { access: 'private' }); // versions never change, so the cache is safe
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}
// Newest version of each application: { id: [paths, oldest first] }
async function versions(prefix) {
  const map = {};
  (await listAll(prefix || 'apps/')).map(function (b) { return b.pathname; }).sort().forEach(function (p) {
    const id = p.split('/')[1]; (map[id] = map[id] || []).push(p);
  });
  return map;
}
async function saveApp(app) {
  const path = 'apps/' + app.id + '/' + String(Date.now()).padStart(15, '0') + '-' + crypto.randomBytes(3).toString('hex') + '.json';
  await blob().put(path, JSON.stringify(app), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
  if (app.created_at) await blob().put('track/' + app.id + '.json', JSON.stringify(publicView(app)),
    { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  return path;
}
function publicView(app) {
  const v = app.status === 'interview' && app.interview;
  return {
    ref: app.id.slice(0, 8).toUpperCase(), name: app.name.split(/\s+/)[0], job: app.job_id === 'other' ? '' : app.job_name,
    status: app.status, created_at: app.created_at,
    interview: v ? { date: v.date, time: v.time, address: v.address, link: v.link, person: v.person } : null
  };
}
async function signedUrl(operation, path, minutes, maxBytes) {
  const until = Date.now() + minutes * 60000;
  const limit = maxBytes ? { maximumSizeInBytes: maxBytes } : {};
  const token = await blob().issueSignedToken(Object.assign({ pathname: path, operations: [operation], validUntil: until }, limit));
  const extra = operation === 'put' ? Object.assign({ addRandomSuffix: false, allowOverwrite: true }, limit) : {};
  return (await blob().presignUrl(token, Object.assign({ operation: operation, pathname: path, access: 'private', validUntil: until }, extra))).presignedUrl;
}

function sha(s) { return crypto.createHash('sha256').update(String(s)).digest(); }
function same(a, b) { return crypto.timingSafeEqual(sha(a), sha(b)); }

// Signed ticket: ties the uploaded files to one application, valid for 3 hours.
function mac(payload) { return crypto.createHmac('sha256', 'latro-careers:' + process.env.GITHUB_TOKEN).update(payload).digest('base64url'); }
function sign(data) { const p = Buffer.from(JSON.stringify(data)).toString('base64url'); return p + '.' + mac(p); }
function verify(ticket) {
  const parts = String(ticket || '').split('.');
  if (parts.length !== 2 || !same(parts[1], mac(parts[0]))) return null;
  try {
    const d = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    return d.exp > Date.now() ? d : null;
  } catch (e) { return null; }
}

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}
function extOf(n) { const m = /\.([a-z0-9]+)$/i.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; }

module.exports = { LIMITS, EXT, blob, ready, listAll, readJSON, versions, saveApp, signedUrl, same, sign, verify, readBody, extOf };
