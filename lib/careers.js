// Shared helpers for the careers API. No npm packages needed.
// Vercel > Settings > Environment Variables:
//   SUPABASE_URL          = https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  = the secret (service_role) key. Server only, never in the page.
const crypto = require('crypto');

const BUCKET = 'job-applications';
const TABLE = 'job_applications';
const MB = 1048576;
const LIMITS = { cv: 10 * MB, portfolio: 50 * MB, portfolioFiles: 8, links: 8 };
const EXT = {
  cv: ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'],
  portfolio: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'webm', 'zip', 'rar', 'ppt', 'pptx', 'doc', 'docx', 'psd', 'ai']
};

function env() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_KEY || '').trim();
  return url && key ? { url, key } : null;
}

async function supa(method, path, body, headers) {
  const e = env();
  const r = await fetch(e.url + path, {
    method,
    headers: Object.assign({ apikey: e.key, Authorization: 'Bearer ' + e.key, 'Content-Type': 'application/json' }, headers || {}),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await r.text();
  if (!r.ok) throw new Error('supabase ' + r.status + ' ' + path.split('?')[0] + ' ' + text.slice(0, 300));
  try { return text ? JSON.parse(text) : null; } catch (x) { return null; }
}

function sha(s) { return crypto.createHash('sha256').update(String(s)).digest(); }
function same(a, b) { return crypto.timingSafeEqual(sha(a), sha(b)); }

// Signed ticket: ties the uploaded files to one application, valid for 3 hours.
function mac(payload) { return crypto.createHmac('sha256', 'latro-careers:' + env().key).update(payload).digest('base64url'); }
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

module.exports = { BUCKET, TABLE, LIMITS, EXT, env, supa, sha, same, sign, verify, readBody, extOf };
