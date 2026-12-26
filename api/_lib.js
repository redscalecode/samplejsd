'use strict';
/* Shared helpers for the JSD booking backend (Vercel serverless functions, no packages needed).
   Storage: Upstash Redis through its REST API (added from the Vercel Marketplace). */
const crypto = require('crypto');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const COOKIE = 'jsd_admin';
const SESSION_HOURS = 12;

async function redis(cmd) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error('storage_not_configured');
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('storage_error');
  return j.result;
}

function send(res, code, obj, headers) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (headers) Object.keys(headers).forEach((k) => res.setHeader(k, headers[k]));
  res.end(JSON.stringify(obj));
}

async function readBody(req, limit) {
  limit = limit || 20000;
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return null; } }
    return req.body;
  }
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) return null; chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { return null; }
}

function ip(req) {
  const f = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (f || (req.socket && req.socket.remoteAddress) || 'unknown').replace(/[^0-9a-fA-F:.]/g, '').slice(0, 45) || 'unknown';
}

async function allow(key, max, seconds) {
  const n = await redis(['INCR', key]);
  if (n === 1) await redis(['EXPIRE', key, String(seconds)]);
  return n <= max;
}

/* same-site check: a request that names another website as its origin is refused */
function sameSite(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function cleanNote(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
}

/* ---- admin session: signed cookie, no server-side session store ---- */
function secret() {
  return process.env.SESSION_SECRET || crypto.createHash('sha256').update('jsd|' + (process.env.ADMIN_PASSWORD || '')).digest('hex');
}
function sign(v) { return crypto.createHmac('sha256', secret()).update(v).digest('base64url'); }
function safeEq(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
function makeToken() { const exp = String(Date.now() + SESSION_HOURS * 3600 * 1000); return exp + '.' + sign(exp); }
function isAdmin(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEq(sig, sign(exp));
}
function cookie(value, maxAge) {
  return COOKIE + '=' + value + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=' + maxAge;
}

module.exports = { redis, send, readBody, ip, allow, sameSite, clean, cleanNote, makeToken, isAdmin, cookie, safeEq, SESSION_HOURS };
