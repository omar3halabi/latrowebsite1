// Public: the applicant opens track.html#<id> from the WhatsApp message and sees where the application is.
// The id is a long random code, and only the few fields below are ever stored in track/<id>.json.
// Answers, notes, salary, files and phone numbers are not in it.
const C = require('../lib/careers');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!C.ready()) return res.status(500).json({ error: 'not_configured' });
  const id = String(C.readBody(req).id || '').toLowerCase();
  if (!UUID.test(id)) return res.status(404).json({ error: 'not_found' });
  try {
    const t = await C.readJSON('track/' + id + '.json');
    return t ? res.status(200).json(t) : res.status(404).json({ error: 'not_found' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'server' });
  }
};
