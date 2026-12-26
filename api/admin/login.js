'use strict';
const L = require('../_lib');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { ok: false }, { Allow: 'POST' });
    if (!L.sameSite(req)) return L.send(res, 403, { ok: false });
    if (!process.env.ADMIN_PASSWORD) return L.send(res, 503, { ok: false, error: 'not_configured' });
    if (!(await L.allow('rl:login:' + L.ip(req), 5, 900))) return L.send(res, 429, { ok: false, error: 'locked' });
    const b = await L.readBody(req, 2000);
    const pw = b && typeof b.password === 'string' ? b.password.slice(0, 200) : '';
    if (!pw || !L.safeEq(pw, process.env.ADMIN_PASSWORD)) return L.send(res, 401, { ok: false, error: 'wrong' });
    return L.send(res, 200, { ok: true }, { 'Set-Cookie': L.cookie(L.makeToken(), L.SESSION_HOURS * 3600) });
  } catch (e) {
    return L.send(res, 503, { ok: false, error: 'unavailable' });
  }
};
