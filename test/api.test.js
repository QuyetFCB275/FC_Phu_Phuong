import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/worker.js';

let proxy, env, cookie;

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
  const res = await call('POST', 'login', { password: 'test-password' });
  cookie = res.headers.get('Set-Cookie').split(';')[0];
});

after(() => proxy.dispose());

beforeEach(async () => {
  await env.DB.batch(
    ['lineup', 'match_stats', 'due_players', 'photos', 'matches', 'dues', 'transactions', 'events', 'players', 'sessions', 'users', 'logins'].map((t) =>
      env.DB.prepare(`DELETE FROM ${t}`),
    ),
  );
  for (const id of ['p1', 'p2']) assert.equal((await admin('PUT', `players/${id}`, player())).status, 200);
});

function call(method, path, body, headers = {}) {
  return worker.fetch(
    new Request(`https://fc.test/api/${path}`, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) }),
    env,
  );
}
const admin = (method, path, body) => call(method, path, body, { Cookie: cookie });
const data = async (headers = { Cookie: cookie }) => (await call('GET', 'data', undefined, headers)).json();

const player = (o) => ({ name: 'Nam', number: 10, position: 'FW', phone: '0900000000', active: true, ...o });
const stat = (o) => ({ player_id: 'p1', goals: 0, assists: 0, yellow: 0, red: 0, ...o });
const match = (o) => ({
  date: '2026-12-20', opponent: 'FC Láng', goals_for: 3, goals_against: 1, note: '',
  stats: [stat({ goals: 2 }), stat({ player_id: 'p2', assists: 1 })], ...o,
});
const due = (o) => ({ date: '2026-12-01', title: 'Quỹ tháng 12', amount: 100000, player_ids: ['p1', 'p2'], ...o });
const event = (o) => ({ date: '2026-12-30', title: 'Liên hoan cuối năm', description: '', ...o });
const jpeg = (size = 10) => new Blob([new Uint8Array([0xff, 0xd8, 0xff]), new Uint8Array(size)]);
function photo({ event_id = 'e1', full = jpeg(50), thumb = jpeg() } = {}) {
  const form = new FormData();
  form.set('event_id', event_id);
  form.set('full', full);
  form.set('thumb', thumb);
  return form;
}

const cookieOf = (res, name) => res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.split(';')[0];
// Đi hết luồng đăng nhập, chỉ giả lập câu trả lời của Google.
async function googleLogin(t, sub, { claims = {}, state, status = 200 } = {}) {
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

test('sai mật khẩu hoặc cookie giả thì không vào được', async () => {
  assert.equal((await call('POST', 'login', { password: 'sai' })).status, 401);
  const [expires, sig] = cookie.replace('session=', '').split('.');
  for (const fake of ['', `session=${Number(expires) + 1}.${sig}`, `session=1.${sig}`, 'session=9999999999.zz']) {
    assert.equal((await call('PUT', 'players/p9', player(), { Cookie: fake })).status, 401, fake);
  }
});

test('phiên hết hạn hoặc đổi mật khẩu thì phải đăng nhập lại', async (t) => {
  t.mock.method(Date, 'now', () => new Date('2100-01-01').getTime());
  assert.equal((await admin('PUT', 'players/p9', player())).status, 401);
  t.mock.restoreAll();
  const res = await worker.fetch(
    new Request('https://fc.test/api/players/p1', { method: 'DELETE', headers: { Cookie: cookie } }),
    { ...env, ADMIN_PASSWORD: 'mat-khau-moi' },
  );
  assert.equal(res.status, 401);
});

test('đăng nhập bị chặn khi thử quá nhiều', async () => {
  const limited = { ...env, LOGIN_LIMITER: { limit: async () => ({ success: false }) } };
  const req = new Request('https://fc.test/api/login', { method: 'POST', body: '{"password":"test-password"}' });
  assert.equal((await worker.fetch(req, limited)).status, 429);
});

test('không phải quản lý thì không ghi được gì', async (t) => {
  const writes = [
    ['PUT', 'players/p1', player()], ['DELETE', 'players/p1'], ['PUT', 'lineup', []],
    ['PUT', 'matches/m1', match()], ['DELETE', 'matches/m1'], ['PUT', 'dues/d1', due()], ['DELETE', 'dues/d1'],
    ['PUT', 'dues/d1/players/p1', { paid: true }], ['PUT', 'transactions/t1', {}], ['DELETE', 'transactions/t1'],
    ['PUT', 'events/e1', event()], ['DELETE', 'events/e1'], ['PUT', 'photos/a1', photo()], ['DELETE', 'photos/a1'],
    ['PUT', 'users/u1', { role: 'admin' }], ['DELETE', 'users/u1'],
  ];
  const pending = await googleLogin(t, 'u1');
  const member = await googleLogin(t, 'u2');
  await admin('PUT', 'users/u2', { role: 'member' });
  for (const Cookie of ['', pending, member]) {
    for (const [method, path, body] of writes) {
      assert.equal((await call(method, path, body, { Cookie })).status, 401, `${method} ${path}`);
    }
  }
  assert.equal((await data()).users.find((u) => u.id === 'u1').role, 'pending');
});

test('số điện thoại chỉ quản lý thấy', async () => {
  assert.equal((await data()).players[0].phone, '0900000000');
  const guest = await data({});
  assert.equal(guest.admin, false);
  assert.equal('phone' in guest.players[0], false);
});

test('sửa cầu thủ, cho nghỉ thì rời đội hình', async () => {
  const spots = [{ player_id: 'p1', x: 50, y: 90 }, { player_id: 'p2', x: 50, y: 20 }];
  assert.equal((await admin('PUT', 'lineup', spots)).status, 200);
  assert.deepEqual((await data()).lineup, spots);
  assert.equal((await admin('PUT', 'players/p1', player({ name: 'Hùng', number: null, active: false }))).status, 200);
  const d = await data();
  assert.deepEqual(d.lineup.map((s) => s.player_id), ['p2']);
  assert.equal(d.players.find((p) => p.id === 'p1').name, 'Hùng');
});

test('cầu thủ chưa rõ vị trí và số áo vẫn lưu được', async () => {
  assert.equal((await admin('PUT', 'players/p3', player({ number: null, position: '', phone: '' }))).status, 200);
  assert.equal((await data()).players.find((p) => p.id === 'p3').position, '');
});

test('lưu và sửa trận đấu', async () => {
  assert.equal((await admin('PUT', 'matches/m1', match())).status, 200);
  assert.equal((await data()).stats.length, 2);
  assert.equal((await admin('PUT', 'matches/m1', match({ goals_for: 1, stats: [stat({ goals: 1 })] }))).status, 200);
  const d = await data();
  assert.equal(d.matches.length, 1);
  assert.deepEqual(d.stats, [{ match_id: 'm1', ...stat({ goals: 1 }) }]);
  assert.equal((await admin('DELETE', 'matches/m1')).status, 200);
  assert.equal((await data()).stats.length, 0);
});

test('lưu trận lỗi thì giữ nguyên trận cũ', async () => {
  await admin('PUT', 'matches/m1', match());
  const res = await admin('PUT', 'matches/m1', match({ opponent: 'Khác', stats: [stat({ player_id: 'khong-co' })] }));
  assert.equal(res.status, 409);
  const d = await data();
  assert.equal(d.matches[0].opponent, 'FC Láng');
  assert.equal(d.stats.length, 2);
});

test('dữ liệu sai bị từ chối', async () => {
  const bad = [
    ['players/p9', player({ name: ' ' })], ['players/p9', player({ position: 'XX' })], ['players/p9', player({ number: 100 })],
    ['matches/m1', match({ date: '2026-02-30' })], ['matches/m1', match({ date: 'abc' })],
    ['matches/m1', match({ goals_for: 1 })], ['matches/m1', match({ goals_for: 1.5 })],
    ['dues/d1', due({ amount: 0 })], ['dues/d1', due({ player_ids: [] })],
    ['transactions/t1', { date: '2026-12-01', kind: 'x', amount: 1, description: 'a' }],
    ['lineup', [{ player_id: 'p1', x: 101, y: 0 }]], ['lineup', {}],
  ];
  for (const [path, body] of bad) assert.equal((await admin('PUT', path, body)).status, 400, JSON.stringify(body));
});

test('sửa đợt thu không làm mất người đã đóng', async () => {
  await admin('PUT', 'dues/d1', due());
  assert.equal((await admin('PUT', 'dues/d1/players/p1', { paid: true })).status, 200);
  assert.equal((await admin('PUT', 'dues/d1/players/khong-co', { paid: true })).status, 404);
  assert.equal((await admin('PUT', 'dues/d1', due({ amount: 150000, player_ids: ['p2'] }))).status, 200);
  const d = await data();
  assert.equal(d.dues[0].amount, 150000);
  assert.deepEqual(d.duePlayers.map((x) => [x.player_id, x.paid]).sort(), [['p1', 1], ['p2', 0]]);
});

test('không xoá được cầu thủ đã có dữ liệu', async () => {
  await admin('PUT', 'matches/m1', match({ stats: [stat()] }));
  assert.equal((await admin('DELETE', 'players/p1')).status, 409);
  assert.equal((await admin('DELETE', 'players/p2')).status, 200);
  assert.deepEqual((await data()).players.map((p) => p.id), ['p1']);
});

test('album ảnh: tải lên, thành viên xem được, xoá', async (t) => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'events/e2', event({ title: 'Sinh nhật đội' }));
  assert.equal((await admin('PUT', 'photos/a1', photo())).status, 200);
  assert.equal((await admin('PUT', 'photos/a2', photo({ event_id: 'e2' }))).status, 200);
  const Cookie = await googleLogin(t, 'u1');
  for (const headers of [{}, { Cookie }]) {
    assert.deepEqual((await data(headers)).photos, []);
    assert.equal((await call('GET', 'photos/a1/full', undefined, headers)).status, 401);
  }
  await admin('PUT', 'users/u1', { role: 'member' });
  assert.deepEqual((await data({ Cookie })).photos, [{ id: 'a1', event_id: 'e1' }, { id: 'a2', event_id: 'e2' }]);
  const res = await call('GET', 'photos/a1/full', undefined, { Cookie });
  assert.equal(res.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await res.arrayBuffer()).byteLength, 53);

  assert.equal((await admin('DELETE', 'events/e1')).status, 409);
  assert.equal((await admin('DELETE', 'photos/a1')).status, 200);
  for (const size of ['full', 'thumb']) assert.equal((await admin('GET', `photos/a1/${size}`)).status, 404);
  assert.equal((await admin('DELETE', 'events/e1')).status, 200);
  const d = await data();
  assert.deepEqual([d.events.map((e) => e.id), d.photos.map((p) => p.id)], [['e2'], ['a2']]);
});

test('ảnh không hợp lệ bị từ chối và không lưu lại gì', async () => {
  await admin('PUT', 'events/e1', event());
  const bad = [
    [photo({ full: new Blob(['<svg onload=alert(1)>']) }), 400], [photo({ full: 'chữ' }), 400], [{ a: 1 }, 400],
    [photo({ full: jpeg(2_000_000) }), 413], [photo({ thumb: jpeg(200_000) }), 413], [photo({ event_id: 'khong-co' }), 404],
  ];
  for (const [body, status] of bad) assert.equal((await admin('PUT', 'photos/bad', body)).status, status);
  assert.equal((await admin('GET', 'photos/bad/full')).status, 404);
  assert.equal((await data()).photos.length, 0);
});

test('đăng nhập Google: người mới chờ duyệt, được duyệt rồi mới xem được quỹ', async (t) => {
  const url = new URL((await call('GET', 'auth/google')).headers.get('Location'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://fc.test/api/auth/callback');

  await admin('PUT', 'dues/d1', due());
  const Cookie = await googleLogin(t, 'u1');
  let d = await data({ Cookie });
  assert.deepEqual(d.user, { id: 'u1', name: 'Đỗ u1', email: 'u1@gmail.com', role: 'pending' });
  assert.deepEqual([d.dues, d.duePlayers, d.users], [[], [], []]);

  assert.equal((await admin('PUT', 'users/u1', { role: 'sếp' })).status, 400);
  assert.equal((await admin('PUT', 'users/khong-co', { role: 'member' })).status, 404);
  await admin('PUT', 'users/u1', { role: 'member' });
  d = await data({ Cookie });
  assert.deepEqual([d.dues.length, d.admin, d.users.length, 'phone' in d.players[0]], [1, false, 0, false]);

  await admin('PUT', 'users/u1', { role: 'admin' });
  assert.equal((await call('PUT', 'players/p9', player(), { Cookie })).status, 200);
  await googleLogin(t, 'u1');
  assert.equal((await data()).users[0].role, 'admin', 'đăng nhập lại không làm mất quyền');

  await admin('DELETE', 'users/u1');
  assert.equal((await data({ Cookie })).user, null);
});

test('đăng nhập Google: từ chối khi có dấu hiệu giả mạo', async (t) => {
  t.mock.method(console, 'error', () => {});
  const cases = [
    { state: 'gia-mao' }, { claims: { aud: 'ung-dung-khac' } }, { claims: { email_verified: false } }, { status: 400 },
  ];
  for (const options of cases) assert.equal(await googleLogin(t, 'u1', options), '/?login=failed', JSON.stringify(options));
  assert.equal((await data()).users.length, 0);
});

test('đăng xuất và hết hạn thì phiên Google không dùng được nữa', async (t) => {
  const first = await googleLogin(t, 'u1');
  const second = await googleLogin(t, 'u1');
  await call('POST', 'logout', {}, { Cookie: first });
  assert.equal((await data({ Cookie: first })).user, null);
  assert.equal((await data({ Cookie: second })).user.id, 'u1');
  const later = Date.now() + 31 * 24 * 3600 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal((await data({ Cookie: second })).user, null);
});

test('nhật ký đăng nhập: ghi cả lần đúng và sai, chỉ quản lý xem được', async (t) => {
  const headers = { 'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'Test/1.0' };
  await call('POST', 'login', { password: 'sai' }, headers);
  await call('POST', 'login', { password: 'test-password' }, headers);
  const Cookie = await googleLogin(t, 'u1');
  const { logins } = await data();
  assert.deepEqual(logins.map((l) => [l.method, l.ok, l.email]), [['google', 1, 'u1@gmail.com'], ['password', 1, ''], ['password', 0, '']]);
  assert.equal(logins[1].ip, '203.0.113.7');
  assert.equal(JSON.stringify(logins).includes('sai'), false, 'không được lưu mật khẩu đã gõ');

  await admin('PUT', 'users/u1', { role: 'member' });
  for (const h of [{}, { Cookie }]) assert.deepEqual((await data(h)).logins, []);
  assert.ok((await data()).users[0].last_seen > 0);

  await admin('DELETE', 'users/u1');
  assert.equal((await data()).logins[0].email, 'u1@gmail.com', 'xoá tài khoản vẫn giữ nhật ký');
  await env.DB.prepare('UPDATE logins SET at = at - 91 * 86400').run();
  await call('POST', 'login', { password: 'sai' });
  assert.equal((await data()).logins.length, 1, 'dòng quá 90 ngày được dọn');
});
