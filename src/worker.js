import { PERMISSIONS } from '../public/js/lib/permissions.js';
import { HttpError, readJson } from './lib/http.js';
import { identify } from './lib/session.js';
import changeHistory from './features/access/change-history.js';
import loginLog from './features/access/login-log.js';
import members, { touchLastSeen } from './features/access/members.js';
import permissions from './features/access/permissions.js';
import signIn from './features/access/sign-in.js';
import teamMembers from './features/access/team-members.js';
import alumni from './features/alumni.js';
import fund from './features/fund.js';
import matches from './features/matches.js';
import players from './features/players.js';

// Mỗi tính năng gồm:
// - read(ctx): các câu SELECT gộp vào GET /api/data; để false nếu người xem không đủ quyền (trả về []).
// - routes: [method, đường dẫn, quyền, xử lý]. Quyền là 'public' (ai cũng được), 'approved' (đã có vai trò)
//   hoặc một quyền trong public/js/lib/permissions.js, ví dụ 'fund.edit'.
const FEATURES = [players, matches, fund, alumni, signIn, members, teamMembers, permissions, loginLog, changeHistory];
const ROUTES = [...FEATURES.flatMap((f) => f.routes), ['GET', 'data', 'public', readAll]];
for (const [method, path, access] of ROUTES) {
  if (!['public', 'approved', ...PERMISSIONS].includes(access)) throw new Error(`Quyền không tồn tại: ${method} ${path} ${access}`);
}

// Trả về mọi dữ liệu mà người đang xem được phép thấy, trong một lần gọi.
async function readAll(ctx) {
  const { env, db, user } = ctx;
  await touchLastSeen(db, user);
  const queries = Object.entries(Object.assign({}, ...FEATURES.map((f) => f.read(ctx))));
  const allowed = queries.filter(([, statement]) => statement);
  // batch() báo lỗi khi không có câu lệnh nào, tức là vai trò Khách bị bỏ hết quyền.
  const results = allowed.length ? await db.batch(allowed.map(([, statement]) => statement)) : [];
  return Response.json({
    user, permissions: ctx.permissions, googleLogin: Boolean(env.GOOGLE_CLIENT_ID),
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
    const identity = await identify(request, env);
    const { user } = identity;
    const can = (permission) => identity.permissions.includes(permission);
    if (access !== 'public' && !(access === 'approved' ? user?.roles.length : can(access))) {
      throw new HttpError(401, user ? 'Bạn chưa có quyền làm việc này. Hãy nhờ quản lý cấp quyền.' : 'Bạn cần đăng nhập để làm việc này.');
    }
    const ctx = { request, env, db: env.DB, ...identity, can, params, json: () => readJson(request) };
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
