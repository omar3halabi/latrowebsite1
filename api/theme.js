// Which theme the portfolio should show, taken from the operation system's 🎨 الثيم button.
// The operation system answers {"t":"christmas"|"ramadan"|"default"} at /api/theme.
// The browser can't ask that site directly (different site), so this function asks it here.
// Optional env var: OPS_URL (default https://latro-operation.vercel.app)
const MAP = { christmas: 'newyear', newyear: 'newyear', ramadan: 'ramadan', default: 'none', none: 'none' };

module.exports = async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex');
  const base = (process.env.OPS_URL || 'https://latro-operation.vercel.app').replace(/\/+$/, '');
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const r = await fetch(base + '/api/theme', { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok) throw new Error('ops ' + r.status);
    const d = await r.json();
    const theme = MAP[String(d && d.t || '').toLowerCase()];
    if (!theme) throw new Error('unknown theme');
    // short cache so a change in the system shows on the portfolio within about a minute
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ theme });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ theme: null });
  }
};
