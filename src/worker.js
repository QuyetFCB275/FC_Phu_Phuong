import { AREAS } from './lib/areas.js';
import { HttpError, readJson } from './lib/http.js';
import { currentUser } from './lib/session.js';
import alumni from './features/alumni.js';
import auth from './features/auth.js';
import fund from './features/fund.js';
import history from './features/history.js';
import matches from './features/matches.js';
import members, { touchLastSeen } from './features/members.js';
import players from './features/players.js';

// Mỗi tính năng gồm:
// - read(ctx): các câu SELECT gộp vào GET /api/data; để false nếu người xem không đủ quyền (trả về []).
// - routes: [method, đường dẫn, quyền, xử lý], quyền là 'public', 'member', 'admin'
//   hoặc tên một việc phụ trách trong lib/areas.js. Quản lý luôn được phép.
const FEATURES = [players, matches, fund, alumni, members, auth, history];
const ROUTES = [...FEATURES.flatMap((f) => f.routes), ['GET', 'data', 'public', readAll]];

// Trả về mọi dữ liệu mà người đang xem được phép thấy, trong một lần gọi.
async function readAll(ctx) {
  const { env, db, user, admin, member, can } = ctx;
  await touchLastSeen(db, user);
  const queries = Object.entries(Object.assign({}, ...FEATURES.map((f) => f.read(ctx))));
  const allowed = queries.filter(([, statement]) => statement);
  const results = await db.batch(allowed.map(([, statement]) => statement));
  return Response.json({
    user, admin, member, can, googleLogin: Boolean(env.GOOGLE_CLIENT_ID),
    ...Object.fromEntries(queries.map(([key]) => [key, []])),
    ...Object.fromEntries(allowed.map(([key], i) => [key, results[i].results])),
  });
}

// So khớp 'dues/:id' với đường dẫn; trả về { id } hoặc null.
function matchPath(pattern, path) {
  const names = pattern.split('/');
  const parts = path.split('/');
  if (names.length !== parts.length) return null;
  const params = {};
  for (const [i, name] of names.entries()) {
    if (name.startsWith(':') && parts[i]) params[name.slice(1)] = parts[i];
    else if (name !== parts[i]) return null;
  }
  return params;
}

async function handleApi(request, env) {
  const path = new URL(request.url).pathname.slice('/api/'.length);
  for (const [method, pattern, access, handle] of ROUTES) {
    const params = method === request.method && matchPath(pattern, path);
    if (!params) continue;
    const user = await currentUser(request, env);
    const admin = user?.role === 'admin';
    const member = admin || user?.role === 'member';
    const can = Object.fromEntries(AREAS.map((area) => [area, admin || (member && user.areas.includes(area))]));
    if (access === 'member' && !member) throw new HttpError(401, 'Chỉ dành cho thành viên đã duyệt');
    // Quyền viết sai chính tả cũng rơi vào đây, nên mặc định là chỉ quản lý được phép.
    if (access !== 'public' && access !== 'member' && !admin && !can[access]) {
      throw new HttpError(401, 'Bạn chưa có quyền làm việc này. Hãy đăng nhập hoặc nhờ quản lý cấp quyền.');
    }
    const ctx = { request, env, db: env.DB, user, admin, member, can, params, json: () => readJson(request) };
    return (await handle(ctx)) ?? Response.json({ ok: true });
  }
  throw new HttpError(404, 'Không có API này');
}

export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    try {
      return await handleApi(request, env);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (/FOREIGN KEY/.test(e.message)) {
        return Response.json({ error: 'Có cầu thủ không còn trong danh sách. Tải lại trang rồi thử lại.' }, { status: 409 });
      }
      console.error(e);
      return Response.json({ error: 'Lỗi máy chủ' }, { status: 500 });
    }
  },
};
