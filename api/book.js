'use strict';
const L = require('./_lib');

const STATUS_NEW = 'new';

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { ok: false, error: 'method' }, { Allow: 'POST' });
    if (!L.sameSite(req)) return L.send(res, 403, { ok: false, error: 'origin' });
    const b = await L.readBody(req);
    if (!b || typeof b !== 'object') return L.send(res, 400, { ok: false, error: 'bad_request' });
    if (b.website) return L.send(res, 200, { ok: true });                     /* spam trap filled: pretend success */

    const rec = {
      ref: L.clean(b.ref, 12).toUpperCase(),
      name: L.clean(b.name, 60),
      phone: L.clean(b.phone, 20),
      pickup: L.clean(b.pickup, 120),
      drop: L.clean(b.drop, 120),
      date: L.clean(b.date, 10),
      time: L.clean(b.time, 5),
      trip: L.clean(b.trip, 60),
      vehicle: L.clean(b.vehicle, 80),
      ac: b.ac === 'Non-A/C' ? 'Non-A/C' : 'A/C',
      notes: L.cleanNote(b.notes, 700)
    };
    const digits = rec.phone.replace(/\D/g, '');
    const bad =
      rec.name.length < 2 ||
      !/^[0-9+\-\s()]+$/.test(rec.phone) || digits.length < 10 || digits.length > 15 ||
      rec.pickup.length < 3 || rec.drop.length < 3 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(rec.date) || !/^\d{2}:\d{2}$/.test(rec.time) ||
      (rec.ref && !/^JSD-[A-Z0-9]{4,8}$/.test(rec.ref));
    if (bad) return L.send(res, 400, { ok: false, error: 'invalid' });

    if (!(await L.allow('rl:book:' + L.ip(req), 6, 600))) return L.send(res, 429, { ok: false, error: 'slow_down' });

    const id = await L.redis(['INCR', 'bk:seq']);
    rec.id = id;
    rec.status = STATUS_NEW;
    rec.created = new Date().toISOString();
    await L.redis(['SET', 'bk:' + id, JSON.stringify(rec)]);
    await L.redis(['LPUSH', 'bk:ids', String(id)]);
    await L.redis(['LTRIM', 'bk:ids', '0', '4999']);
    return L.send(res, 200, { ok: true, id });
  } catch (e) {
    return L.send(res, 503, { ok: false, error: e.message === 'storage_not_configured' ? 'not_configured' : 'unavailable' });
  }
};
