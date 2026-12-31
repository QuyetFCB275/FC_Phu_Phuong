// Dựng Worker thật với database và KV trong bộ nhớ. Mỗi file test import file này sẽ có môi trường riêng.
import { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/worker.js';

let proxy;
export let env;
export let cookie; // phiên của quản lý
let seedRoles; // các vai trò có sẵn trong migration

before(async () => {
  proxy = await getPlatformProxy({ persist: false });
  env = {
    DB: proxy.env.DB,
    PHOTOS: proxy.env.PHOTOS,
    ADMIN_PASSWORD: 'test-password',
    GOOGLE_CLIENT_ID: 'client-id',
    GOOGLE_CLIENT_SECRET: 'client-secret',
    LOGIN_LIMITER: { limit: async () => ({ success: true }) },
  };
  const dir = new URL('../migrations/', import.meta.url);
  const sql = readdirSync(dir).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n').replace(/--.*$/gm, '');
  await env.DB.batch(sql.split(';').filter((s) => s.trim()).map((s) => env.DB.prepare(s)));
  seedRoles = (await env.DB.prepare('SELECT * FROM roles').all()).results;
  const res = await call('POST', 'login', { password: 'test-password' });
  cookie = res.headers.get('Set-Cookie').split(';')[0];
});

after(() => proxy.dispose());

beforeEach(async () => {
  await env.DB.batch(
    ['lineup', 'match_stats', 'due_players', 'photos', 'matches', 'dues', 'transactions', 'events', 'players', 'sessions', 'user_roles', 'users', 'roles', 'logins', 'changes'].map((t) =>
      env.DB.prepare(`DELETE FROM ${t}`),
    ),
  );
  await env.DB.batch(seedRoles.map((r) => env.DB.prepare('INSERT INTO roles VALUES (?, ?, ?)').bind(r.id, r.name, r.permissions)));
  for (const id of ['p1', 'p2']) assert.equal((await admin('PUT', `players/${id}`, player())).status, 200);
});

export const fetchWith = (request, changes) => worker.fetch(request, { ...env, ...changes });
export function call(method, path, body, headers = {}) {
  return worker.fetch(
    new Request(`https://fc.test/api/${path}`, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) }),
    env,
  );
}
export const admin = (method, path, body) => call(method, path, body, { Cookie: cookie });
export const data = async (headers = { Cookie: cookie }) => (await call('GET', 'data', undefined, headers)).json();

export const player = (o) => ({ name: 'Nam', number: 10, position: 'FW', phone: '0900000000', active: true, ...o });
export const stat = (o) => ({ player_id: 'p1', goals: 0, assists: 0, yellow: 0, red: 0, ...o });
export const match = (o) => ({
  date: '2026-12-20', opponent: 'FC Láng', goals_for: 3, goals_against: 1, note: '',
  stats: [stat({ goals: 2 }), stat({ player_id: 'p2', assists: 1 })], ...o,
});
export const due = (o) => ({ date: '2026-12-01', title: 'Quỹ tháng 12', amount: 100000, player_ids: ['p1', 'p2'], ...o });
export const event = (o) => ({ date: '2026-12-30', title: 'Liên hoan cuối năm', description: '', ...o });
export const jpeg = (size = 10) => new Blob([new Uint8Array([0xff, 0xd8, 0xff]), new Uint8Array(size)]);
export function photo({ event_id = 'e1', full = jpeg(50), thumb = jpeg() } = {}) {
  const form = new FormData();
  form.set('event_id', event_id);
  form.set('full', full);
  form.set('thumb', thumb);
  return form;
}

export function avatar(file = jpeg(50)) {
  const form = new FormData();
  form.set('avatar', file);
  return form;
}

// Khoá giả thay cho passwordKey(), vì băm thật mất khoảng 0,1 giây.
export const key = (c) => c.repeat(64);
// Đăng ký bằng số điện thoại; trả về cookie của phiên và id tài khoản.
export async function register(phone, { name = 'Đỗ Bình', secret = key('a') } = {}) {
  const res = await call('POST', 'register', { name, phone, key: secret });
  assert.equal(res.status, 200);
  const Cookie = cookieOf(res, 'session');
  return { Cookie, id: (await data({ Cookie })).user.id };
}

const cookieOf = (res, name) => res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.split(';')[0];
// Đi hết luồng đăng nhập, chỉ giả lập câu trả lời của Google.
export async function googleLogin(t, sub, { claims = {}, state, status = 200 } = {}) {
  const start = await call('GET', 'auth/google');
  const stateCookie = cookieOf(start, 'oauth_state');
  const profile = { aud: 'client-id', sub, email: `${sub}@gmail.com`, email_verified: true, name: `Đỗ ${sub}`, ...claims };
  const idToken = `x.${Buffer.from(JSON.stringify(profile)).toString('base64url')}.x`;
  const google = t.mock.method(globalThis, 'fetch', async () => Response.json({ id_token: idToken }, { status }));
  const query = new URLSearchParams({ code: 'ma', state: state ?? stateCookie.split('=')[1] });
  const res = await call('GET', `auth/callback?${query}`, undefined, { Cookie: stateCookie });
  google.mock.restore();
  assert.equal(res.status, 302);
  return cookieOf(res, 'session') ?? res.headers.get('Location');
}

// Đăng nhập bằng một tài khoản Google có sẵn các vai trò này. permissions là quyền riêng, tạo thành một vai trò tạm.
export async function loginAs(t, sub, { roles = [], permissions, playerId = null } = {}) {
  const Cookie = await googleLogin(t, sub);
  const ids = [...roles];
  if (permissions) {
    await env.DB.prepare('INSERT INTO roles VALUES (?1, ?1, ?2)').bind(`tam-${sub}`, JSON.stringify(permissions)).run();
    ids.push(`tam-${sub}`);
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET player_id = ? WHERE id = ?').bind(playerId, sub),
    ...ids.map((id) => env.DB.prepare('INSERT INTO user_roles VALUES (?, ?)').bind(sub, id)),
  ]);
  return Cookie;
}
