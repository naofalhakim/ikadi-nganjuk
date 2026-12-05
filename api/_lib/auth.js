// Sesi admin: cookie bertanda tangan HMAC, cek password, cek env.
import crypto from 'node:crypto';

export const COOKIE_NAME = 'ikadi_admin';
export const SESSION_SECONDS = 8 * 60 * 60;

// Error dengan status HTTP; ditangkap handler dan dijadikan respons JSON.
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Pastikan env wajib ada. Hanya NAMA yang disebut di pesan, tidak pernah nilainya.
export function requireEnv(...names) {
  for (const n of names) {
    if (!process.env[n]) throw new HttpError(500, `Server belum dikonfigurasi: ${n}`);
  }
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const hmac = (data) => crypto.createHmac('sha256', process.env.SESSION_SECRET).update(data).digest();

// Nilai cookie: base64url(JSON{nama, exp}).base64url(HMAC-SHA256)
export function signSession(nama, now = Date.now()) {
  requireEnv('SESSION_SECRET');
  const body = b64u(JSON.stringify({ nama, exp: Math.floor(now / 1000) + SESSION_SECONDS }));
  return `${body}.${b64u(hmac(body))}`;
}

// Mengembalikan { nama } bila sah dan belum kedaluwarsa, selain itu null.
export function verifySession(value, now = Date.now()) {
  if (!process.env.SESSION_SECRET || typeof value !== 'string') return null;
  const parts = value.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const given = Buffer.from(parts[1], 'base64url');
  const expected = hmac(parts[0]);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const { nama, exp } = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (typeof nama !== 'string' || !nama || typeof exp !== 'number' || exp * 1000 <= now) return null;
    return { nama };
  } catch {
    return null;
  }
}

function readCookie(req, name) {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

// Sesi dari request, atau null.
export const getSession = (req) => verifySession(readCookie(req, COOKIE_NAME));

// Lempar 401 bila belum login; selain itu kembalikan { nama }.
export function requireSession(req) {
  const s = getSession(req);
  if (!s) throw new HttpError(401, 'Belum masuk');
  return s;
}

// Bandingkan password: hash kedua sisi lalu timingSafeEqual (panjang sama, tidak bocor panjang).
export function checkPassword(input) {
  requireEnv('ADMIN_PASSWORD');
  const h = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest();
  return crypto.timingSafeEqual(h(input), h(process.env.ADMIN_PASSWORD));
}

const cookieAttrs = 'HttpOnly; Secure; SameSite=Strict; Path=/';
export const sessionCookie = (value) => `${COOKIE_NAME}=${value}; ${cookieAttrs}; Max-Age=${SESSION_SECONDS}`;
export const clearedCookie = () => `${COOKIE_NAME}=; ${cookieAttrs}; Max-Age=0`;

// Nama editor: satu baris, tanpa karakter kontrol, spasi dirapikan. Untuk cookie & pesan commit.
export function cleanName(raw) {
  // eslint-disable-next-line no-control-regex
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}
