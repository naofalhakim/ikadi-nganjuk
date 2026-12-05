// POST /api/logout -> 200, cookie sesi dihapus
import { clearedCookie } from './_lib/auth.js';
import { route, send } from './_lib/http.js';

export default route(['POST'], async (req, res) => {
  send(res, 200, {}, { 'Set-Cookie': clearedCookie() });
});
