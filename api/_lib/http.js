// Pembantu HTTP kecil untuk handler: respons JSON, guard method, baca body.
import { HttpError } from './auth.js';

export function send(res, status, body, headers = {}) {
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.status(status).json(body ?? {});
}

// Membungkus handler: guard method, tangkap HttpError -> JSON { error, ...extra }.
export function route(methods, fn) {
  return async function handler(req, res) {
    try {
      if (!methods.includes(req.method)) {
        res.setHeader('Allow', methods.join(', '));
        throw new HttpError(405, 'Method tidak diizinkan');
      }
      await fn(req, res);
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.message, ...err.extra });
      console.error('Kesalahan tak terduga:', err?.message || err);
      send(res, 500, { error: 'Terjadi kesalahan di server' });
    }
  };
}

const MAX_BODY = 5 * 1024 * 1024;

// Body JSON berupa objek. JSON rusak / bukan objek -> 400.
export async function readJson(req) {
  let body;
  try {
    body = req.body;
  } catch {
    throw new HttpError(400, 'JSON tidak valid');
  }
  if (body === undefined || body === null || body === '') {
    // Belum diurai runtime: baca stream sendiri.
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw new HttpError(413, 'Permintaan terlalu besar');
      chunks.push(c);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { throw new HttpError(400, 'JSON tidak valid'); }
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Body harus berupa objek JSON');
  return body;
}
