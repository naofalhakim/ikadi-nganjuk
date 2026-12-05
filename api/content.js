// GET  /api/content -> 200 { content, sha, nama }
// PUT  /api/content { content, sha } -> 200 { sha, commitUrl } | 409 | 422
import { HttpError, requireEnv, requireSession, cleanName } from './_lib/auth.js';
import { getFile, putFile, ConflictError } from './_lib/github.js';
import { route, readJson, send } from './_lib/http.js';
import { validateContent, canonicalize, changedKeys, menuLabels } from './_lib/schema.js';

const FILE = 'content/site.json';

function parseRemote(text) {
  try { return JSON.parse(text); } catch { throw new HttpError(502, `${FILE} di GitHub bukan JSON yang valid`); }
}

export default route(['GET', 'PUT'], async (req, res) => {
  requireEnv('SESSION_SECRET', 'GITHUB_TOKEN');
  const { nama } = requireSession(req);

  if (req.method === 'GET') {
    const { text, sha } = await getFile(FILE);
    return send(res, 200, { content: parseRemote(text), sha, nama });
  }

  const body = await readJson(req);
  if (typeof body.sha !== 'string' || !/^[0-9a-f]{40}$/.test(body.sha)) throw new HttpError(400, 'sha wajib diisi');
  const { ok, errors } = validateContent(body.content);
  if (!ok) throw new HttpError(422, 'Konten tidak valid', { detail: errors });
  const content = canonicalize(body.content);

  const current = await getFile(FILE);
  if (current.sha !== body.sha) throw new ConflictError();

  const changed = changedKeys(parseRemote(current.text), content);
  if (!changed.length) return send(res, 200, { sha: current.sha, commitUrl: null, unchanged: true });

  const label = menuLabels(changed).join(', ') || 'konten';
  const message = `CMS: ubah ${label} — oleh ${cleanName(nama)}`;
  const result = await putFile(FILE, `${JSON.stringify(content, null, 2)}\n`, message, body.sha);
  send(res, 200, { sha: result.sha, commitUrl: result.commitUrl });
});
