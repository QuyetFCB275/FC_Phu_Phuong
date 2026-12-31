// Đăng nhập và đăng xuất.
import { hashToken, now, randomToken, sign, verify } from '../../lib/crypto.js';
import { clientIp, cookie, HttpError, readCookie, redirect } from '../../lib/http.js';
import { changePassword, phoneLabel, readPasswordHash, readPhoneNumber } from '../../lib/phone-accounts.js';
import { newSession, SESSION_SECONDS } from '../../lib/session.js';
import { text } from '../../lib/validate.js';
import { auditLogin } from './login-log.js';

async function limitAttempts({ request, env }, prefix = '') {
  if (!(await env.LOGIN_LIMITER.limit({ key: prefix + clientIp(request) })).success) {
    throw new HttpError(429, 'Thử quá nhiều lần, đợi một phút rồi thử lại');
  }
}

const sessionResponse = (request, token) =>
  Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', token, SESSION_SECONDS) } });

async function login(ctx) {
  const { request, env, json } = ctx;
  const body = await json();
  if (!env.ADMIN_PASSWORD) throw new HttpError(500, 'Chưa cấu hình ADMIN_PASSWORD');
  await limitAttempts(ctx);
  const password = text(body.password, 'mật khẩu', 200);
  const ok = await verify(password, 'login', await sign(env.ADMIN_PASSWORD, 'login'));
  await env.DB.batch(auditLogin(request, env, { method: 'password', ok }));
  if (!ok) throw new HttpError(401, 'Sai mật khẩu');
  const expires = String(now() + SESSION_SECONDS);
  const token = `${expires}.${await sign(env.ADMIN_PASSWORD, expires)}`;
  return sessionResponse(request, token);
}

async function logout({ request, env }) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(readCookie(request, 'session'))).run();
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', '', 0) } });
}

// --- Tài khoản bằng số điện thoại và mật khẩu ---

async function register(ctx) {
  const { request, env, db, json } = ctx;
  await limitAttempts(ctx, 'register:');
  const body = await json();
  const name = text(body.name, 'tên', 60);
  const phone = readPhoneNumber(body.phone);
  const hash = await readPasswordHash(body.key);
  const id = crypto.randomUUID();
  const email = phoneLabel(phone);
  const { token, statements } = await newSession(db, id);
  await db.batch([
    db.prepare('INSERT INTO users (id, email, name, phone, password_hash, password_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, email, name, phone, hash, now()),
    ...statements,
    ...auditLogin(request, env, { method: 'password', ok: true, name, email }),
  ]).catch((e) => {
    throw /UNIQUE/.test(e.message) ? new HttpError(409, 'Số này đã có tài khoản. Hãy đăng nhập, hoặc nhờ quản lý đặt lại mật khẩu nếu quên.') : e;
  });
  return sessionResponse(request, token);
}

async function phoneLogin(ctx) {
  const { request, env, db, json } = ctx;
  await limitAttempts(ctx);
  const body = await json();
  const phone = readPhoneNumber(body.phone);
  const hash = await readPasswordHash(body.key);
  const user = await db.prepare('SELECT id, name, password_hash FROM users WHERE phone = ?').bind(phone).first();
  const ok = user?.password_hash === hash;
  const audit = auditLogin(request, env, { method: 'password', ok, name: user?.name, email: phoneLabel(phone) });
  if (!ok) {
    await db.batch(audit);
    // Cùng một câu cho cả hai trường hợp, để không dò được số nào đã có tài khoản.
    throw new HttpError(401, 'Sai số điện thoại hoặc mật khẩu');
  }
  const { token, statements } = await newSession(db, user.id);
  await db.batch([...statements, ...audit]);
  return sessionResponse(request, token);
}

async function changeMyPassword(ctx) {
  const { request, db, user, json } = ctx;
  if (!user.phone) throw new HttpError(400, 'Tài khoản này không đăng nhập bằng số điện thoại nên không có mật khẩu để đổi');
  await limitAttempts(ctx);
  const body = await json();
  const old = await readPasswordHash(body.old_key);
  const hash = await readPasswordHash(body.key);
  if (!(await db.prepare('SELECT 1 FROM users WHERE id = ? AND password_hash = ?').bind(user.id, old).first())) {
    throw new HttpError(400, 'Mật khẩu hiện tại chưa đúng');
  }
  await changePassword(ctx, user.id, hash, await hashToken(readCookie(request, 'session')));
}

// --- Đăng nhập bằng Google (OAuth 2.0, authorization code) ---

const callbackUrl = (request) => `${new URL(request.url).origin}/api/auth/callback`;

function googleStart({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(404, 'Chưa cấu hình đăng nhập Google');
  const state = randomToken();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  // Lax: Google chuyển hướng về từ trang khác, cookie Strict sẽ không được gửi kèm.
  return redirect(url.href, cookie(request, 'oauth_state', state, 600, 'Lax'));
}

async function googleProfile(request, env, code) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(request),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Google từ chối mã đăng nhập: ${res.status} ${await res.text()}`);
  // id_token nhận thẳng từ Google qua HTTPS nên không cần kiểm tra chữ ký.
  const payload = (await res.json()).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const profile = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))));
  if (profile.aud !== env.GOOGLE_CLIENT_ID || !profile.email_verified) throw new Error('id_token không hợp lệ');
  return profile;
}

async function googleCallback({ request, env }) {
  const clearState = cookie(request, 'oauth_state', '', 0, 'Lax');
  try {
    const params = new URL(request.url).searchParams;
    if (params.get('error') === 'access_denied') return redirect('/', clearState);
    const state = readCookie(request, 'oauth_state');
    if (!state || state !== params.get('state')) throw new Error('state không khớp');
    const profile = await googleProfile(request, env, params.get('code'));
    const { token, statements } = await newSession(env.DB, profile.sub);
    const name = (profile.name || profile.email).slice(0, 100);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, email, name) VALUES (?1, ?2, ?3)
         ON CONFLICT (id) DO UPDATE SET email = ?2, name = ?3`,
      ).bind(profile.sub, profile.email, name),
      ...statements,
      ...auditLogin(request, env, { method: 'google', ok: true, name, email: profile.email }),
    ]);
    return redirect('/', clearState, cookie(request, 'session', token, SESSION_SECONDS));
  } catch (e) {
    console.error(e);
    return redirect('/?login=failed', clearState);
  }
}

export default {
  read: () => ({}),
  routes: [
    ['POST', 'login', 'public', login],
    ['POST', 'login/phone', 'public', phoneLogin],
    ['POST', 'register', 'public', register],
    ['PUT', 'me/password', 'approved', changeMyPassword],
    ['POST', 'logout', 'public', logout],
    ['GET', 'auth/google', 'public', googleStart],
    ['GET', 'auth/callback', 'public', googleCallback],
  ],
};
