// Đăng nhập, đăng xuất và nhật ký đăng nhập.
import { hashToken, now, randomToken, sign, verify } from '../lib/crypto.js';
import { clientIp, cookie, HttpError, readCookie, redirect } from '../lib/http.js';
import { SESSION_SECONDS } from '../lib/session.js';
import { text } from '../lib/validate.js';

const AUDIT_SECONDS = 90 * 24 * 3600;

// Các câu lệnh ghi một dòng nhật ký và dọn những dòng quá 90 ngày.
function auditLogin(request, env, { method, ok, name = '', email = '' }) {
  return [
    env.DB.prepare('INSERT INTO logins (at, method, ok, name, email, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(now(), method, ok ? 1 : 0, name, email, clientIp(request), (request.headers.get('User-Agent') ?? '').slice(0, 300)),
    env.DB.prepare('DELETE FROM logins WHERE at <= ?').bind(now() - AUDIT_SECONDS),
  ];
}

async function login({ request, env, json }) {
  const body = await json();
  if (!env.ADMIN_PASSWORD) throw new HttpError(500, 'Chưa cấu hình ADMIN_PASSWORD');
  if (!(await env.LOGIN_LIMITER.limit({ key: clientIp(request) })).success) {
    throw new HttpError(429, 'Thử quá nhiều lần, đợi một phút rồi thử lại');
  }
  const password = text(body.password, 'mật khẩu', 200);
  const ok = await verify(password, 'login', await sign(env.ADMIN_PASSWORD, 'login'));
  await env.DB.batch(auditLogin(request, env, { method: 'password', ok }));
  if (!ok) throw new HttpError(401, 'Sai mật khẩu');
  const expires = String(now() + SESSION_SECONDS);
  const token = `${expires}.${await sign(env.ADMIN_PASSWORD, expires)}`;
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', token, SESSION_SECONDS) } });
}

async function logout({ request, env }) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(readCookie(request, 'session'))).run();
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', '', 0) } });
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
    const token = randomToken();
    const name = (profile.name || profile.email).slice(0, 100);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, email, name) VALUES (?1, ?2, ?3)
         ON CONFLICT (id) DO UPDATE SET email = ?2, name = ?3`,
      ).bind(profile.sub, profile.email, name),
      env.DB.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now()),
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)')
        .bind(await hashToken(token), profile.sub, now() + SESSION_SECONDS),
      ...auditLogin(request, env, { method: 'google', ok: true, name, email: profile.email }),
    ]);
    return redirect('/', clearState, cookie(request, 'session', token, SESSION_SECONDS));
  } catch (e) {
    console.error(e);
    return redirect('/?login=failed', clearState);
  }
}

export default {
  read: ({ db, admin }) => ({
    logins: admin && db.prepare('SELECT * FROM logins ORDER BY at DESC, rowid DESC LIMIT 200'),
  }),
  routes: [
    ['POST', 'login', 'public', login],
    ['POST', 'logout', 'public', logout],
    ['GET', 'auth/google', 'public', googleStart],
    ['GET', 'auth/callback', 'public', googleCallback],
  ],
};
