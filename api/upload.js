// POST /api/upload { filename, contentType, dataBase64 } -> 200 { path }
import crypto from 'node:crypto';
import { HttpError, requireEnv, requireSession, cleanName } from './_lib/auth.js';
import { putFile, ConflictError } from './_lib/github.js';
import { route, readJson, send } from './_lib/http.js';

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Jenis gambar sebenarnya dari magic bytes (jpeg / png / webp), atau null.
function sniff(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function slugify(filename) {
  const base = String(filename || '').split(/[\\/]/).pop().replace(/\.[^.]*$/, '');
  const slug = base.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return slug || 'foto';
}

export default route(['POST'], async (req, res) => {
  requireEnv('SESSION_SECRET', 'GITHUB_TOKEN');
  const { nama } = requireSession(req);
  const body = await readJson(req);

  const ext = TYPES[body.contentType];
  if (!ext) throw new HttpError(415, 'Format foto harus JPEG, PNG, atau WebP');
  const b64 = typeof body.dataBase64 === 'string' ? body.dataBase64.replace(/^data:[^,]*,/, '').trim() : '';
  if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new HttpError(400, 'dataBase64 tidak valid');
  if (Math.floor((b64.length * 3) / 4) > MAX_BYTES + 3) throw new HttpError(413, 'Ukuran foto maksimal 3 MB');
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.length > MAX_BYTES) throw new HttpError(413, 'Ukuran foto maksimal 3 MB');
  if (sniff(bytes) !== body.contentType) throw new HttpError(415, 'Isi file bukan JPEG, PNG, atau WebP yang valid');

  // Folder berdasarkan waktu WIB (UTC+7).
  const wib = new Date(Date.now() + 7 * 3600 * 1000).toISOString();
  const dir = `assets/uploads/${wib.slice(0, 4)}/${wib.slice(5, 7)}`;
  const slug = slugify(body.filename);
  const message = `CMS: unggah foto — oleh ${cleanName(nama)}`;

  for (let attempt = 0; ; attempt++) {
    const path = `${dir}/${slug}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    try {
      await putFile(path, bytes, message);
      return send(res, 200, { path: `/${path}` });
    } catch (err) {
      // Nama bentrok (sangat jarang): coba sekali lagi dengan sufiks acak baru.
      if (err instanceof ConflictError && attempt < 1) continue;
      throw err instanceof ConflictError ? new HttpError(500, 'Gagal menyimpan foto, coba lagi') : err;
    }
  }
});
