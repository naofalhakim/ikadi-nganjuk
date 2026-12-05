// POST /api/login  { password, nama } -> 200 { nama } + cookie sesi
import { HttpError, requireEnv, checkPassword, signSession, sessionCookie, cleanName } from './_lib/auth.js';
import { route, readJson, send } from './_lib/http.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default route(['POST'], async (req, res) => {
  requireEnv('ADMIN_PASSWORD', 'SESSION_SECRET');
  const body = await readJson(req);
  const nama = cleanName(body.nama);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!nama) throw new HttpError(400, 'Nama editor wajib diisi');
  if (nama.length > 60) throw new HttpError(400, 'Nama editor maksimal 60 karakter');
  if (!password) throw new HttpError(400, 'Password wajib diisi');
  if (password.length > 200 || !checkPassword(password)) {
    await sleep(1000);
    throw new HttpError(401, 'Password salah');
  }
  send(res, 200, { nama }, { 'Set-Cookie': sessionCookie(signSession(nama)) });
});
