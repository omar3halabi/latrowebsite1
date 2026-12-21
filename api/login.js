// LATRO dashboard login.
// The GitHub token lives ONLY in Vercel Environment Variables (never in the code).
// Vercel → Project → Settings → Environment Variables:
//   ADMIN_PASSWORD  = the dashboard password
//   GITHUB_TOKEN    = fine-grained token with "Contents: Read and write" on the site repo
// Optional: GITHUB_OWNER (default omar3halabi), GITHUB_REPO (default latrowebsite1),
//           GITHUB_BRANCH (default main), SITE_FOLDER (default empty)
const crypto = require('crypto');

function sha(s) { return crypto.createHash('sha256').update(String(s)).digest(); }

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const password = process.env.ADMIN_PASSWORD;
  const token = process.env.GITHUB_TOKEN;
  if (!password || !token) return res.status(500).json({ error: 'not_configured' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const given = (body && body.password) || '';

  // slow down guessing
  await new Promise(function (r) { setTimeout(r, 600); });

  if (!crypto.timingSafeEqual(sha(given), sha(password))) {
    return res.status(401).json({ error: 'wrong_password' });
  }

  return res.status(200).json({
    token: token,
    owner: process.env.GITHUB_OWNER || 'omar3halabi',
    repo: process.env.GITHUB_REPO || 'latrowebsite1',
    branch: process.env.GITHUB_BRANCH || 'main',
    base: process.env.SITE_FOLDER || ''
  });
};
