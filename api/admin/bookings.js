'use strict';
const L = require('../_lib');

const STATUSES = ['new', 'confirmed', 'done', 'cancelled'];

module.exports = async (req, res) => {
  try {
    if (!L.isAdmin(req)) return L.send(res, 401, { ok: false, error: 'login' });
    if (req.method === 'GET') {
      const ids = await L.redis(['LRANGE', 'bk:ids', '0', '499']);
      if (!ids || !ids.length) return L.send(res, 200, { ok: true, bookings: [] });
      const rows = await L.redis(['MGET'].concat(ids.map((i) => 'bk:' + i)));
      const bookings = rows.map((r) => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean);
      return L.send(res, 200, { ok: true, bookings });
    }
    /* changes need a custom header: a form on another website cannot send it */
    if (req.headers['x-jsd-admin'] !== '1' || !L.sameSite(req)) return L.send(res, 403, { ok: false });
    const b = await L.readBody(req, 2000);
    const id = b && /^\d{1,12}$/.test(String(b.id)) ? String(b.id) : '';
    if (!id) return L.send(res, 400, { ok: false, error: 'bad_id' });
    if (req.method === 'PATCH') {
      if (STATUSES.indexOf(b.status) < 0) return L.send(res, 400, { ok: false, error: 'bad_status' });
      const raw = await L.redis(['GET', 'bk:' + id]);
      if (!raw) return L.send(res, 404, { ok: false });
      const rec = JSON.parse(raw); rec.status = b.status;
      await L.redis(['SET', 'bk:' + id, JSON.stringify(rec)]);
      return L.send(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      await L.redis(['LREM', 'bk:ids', '0', id]);
      await L.redis(['DEL', 'bk:' + id]);
      return L.send(res, 200, { ok: true });
    }
    return L.send(res, 405, { ok: false }, { Allow: 'GET, PATCH, DELETE' });
  } catch (e) {
    return L.send(res, 503, { ok: false, error: 'unavailable' });
  }
};
