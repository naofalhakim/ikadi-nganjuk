// Baca/tulis file lewat GitHub Contents API pada branch yang dikonfigurasi.
import { HttpError, requireEnv } from './auth.js';

const API = 'https://api.github.com';

export function config() {
  requireEnv('GITHUB_TOKEN');
  const e = process.env;
  const repo = e.GITHUB_REPO
    || (e.VERCEL_GIT_REPO_OWNER && e.VERCEL_GIT_REPO_SLUG ? `${e.VERCEL_GIT_REPO_OWNER}/${e.VERCEL_GIT_REPO_SLUG}` : 'naofalhakim/ikadi-nganjuk');
  const branch = e.GITHUB_BRANCH || e.VERCEL_GIT_COMMIT_REF || 'main';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new HttpError(500, 'Server belum dikonfigurasi: GITHUB_REPO');
  if (!branch || /[\s~^:?*[\\]|\.\.|\/\/|^\/|\/$/.test(branch)) throw new HttpError(500, 'Server belum dikonfigurasi: GITHUB_BRANCH');
  return { repo, branch, token: e.GITHUB_TOKEN };
}

const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');

async function gh(cfg, method, url, body) {
  let res;
  try {
    res = await fetch(`${API}${url}`, {
      method,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'ikadi-nganjuk-cms',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new HttpError(502, 'Tidak dapat menghubungi GitHub, coba lagi');
  }
  let data = null;
  try { data = await res.json(); } catch { /* body kosong / bukan JSON */ }
  return { status: res.status, ok: res.ok, data };
}

// Kegagalan dari GitHub -> HttpError. Token tidak pernah masuk ke pesan.
function fail(r, what) {
  const detail = typeof r.data?.message === 'string' ? r.data.message : '';
  console.error(`GitHub ${what} gagal: ${r.status} ${detail}`);
  if (r.status === 404) return new HttpError(502, `GitHub: ${what} tidak ditemukan (periksa GITHUB_REPO, GITHUB_BRANCH, dan akses token)`);
  if (r.status === 401 || r.status === 403) return new HttpError(502, 'GitHub menolak akses (periksa GITHUB_TOKEN dan izin Contents: read & write)');
  return new HttpError(502, `GitHub error (${r.status})`);
}

// { text, sha } -- isi file didekode sebagai UTF-8.
export async function getFile(path) {
  const cfg = config();
  const r = await gh(cfg, 'GET', `/repos/${cfg.repo}/contents/${encPath(path)}?ref=${encodeURIComponent(cfg.branch)}`);
  if (!r.ok) throw fail(r, `file ${path}`);
  if (Array.isArray(r.data) || r.data?.type !== 'file') throw new HttpError(502, `GitHub: ${path} bukan file`);
  let b64 = r.data.content;
  if (!b64 && r.data.sha) {
    // File > 1 MB: Contents API tidak menyertakan isi, ambil lewat blob.
    const b = await gh(cfg, 'GET', `/repos/${cfg.repo}/git/blobs/${r.data.sha}`);
    if (!b.ok) throw fail(b, `blob ${path}`);
    b64 = b.data.content;
  }
  return { text: Buffer.from(b64 || '', 'base64').toString('utf8'), sha: r.data.sha };
}

export class ConflictError extends HttpError {
  constructor() { super(409, 'conflict'); }
}

// Buat/ubah file. content: string (UTF-8) atau Buffer. sha wajib untuk mengubah file yang sudah ada.
// Mengembalikan { sha (blob baru), commitUrl }. Sha tidak cocok -> ConflictError (409).
export async function putFile(path, content, message, sha) {
  const cfg = config();
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
  const r = await gh(cfg, 'PUT', `/repos/${cfg.repo}/contents/${encPath(path)}`, {
    message,
    content: buf.toString('base64'),
    branch: cfg.branch,
    ...(sha ? { sha } : {}),
  });
  if (r.status === 409 || (r.status === 422 && /sha/i.test(r.data?.message || ''))) throw new ConflictError();
  if (!r.ok) throw fail(r, `commit ${path}`);
  return { sha: r.data.content?.sha, commitUrl: r.data.commit?.html_url };
}
