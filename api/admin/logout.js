'use strict';
const L = require('../_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { ok: false }, { Allow: 'POST' });
  return L.send(res, 200, { ok: true }, { 'Set-Cookie': L.cookie('', 0) });
};
