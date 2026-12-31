import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, cookie, data, fetchWith, googleLogin, player } from './helpers.js';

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
  const res = await fetchWith(
    new Request('https://fc.test/api/players/p1', { method: 'DELETE', headers: { Cookie: cookie } }),
    { ADMIN_PASSWORD: 'mat-khau-moi' },
  );
  assert.equal(res.status, 401);
});

test('đăng nhập bị chặn khi thử quá nhiều', async () => {
  const limited = { LOGIN_LIMITER: { limit: async () => ({ success: false }) } };
  const req = new Request('https://fc.test/api/login', { method: 'POST', body: '{"password":"test-password"}' });
  assert.equal((await fetchWith(req, limited)).status, 429);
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

test('người mới đăng nhập chưa có vai trò nào và chỉ có quyền của Khách', async (t) => {
  const Cookie = await googleLogin(t, 'u1');
  const guest = await data({});
  const mine = await data({ Cookie });
  assert.equal(guest.user, null);
  assert.deepEqual([mine.user.id, mine.user.roles], ['u1', []]);
  assert.deepEqual(mine.permissions, ['players.view', 'lineup.view', 'matches.view', 'stats.view']);
  assert.deepEqual(mine.permissions, guest.permissions);
  assert.equal((await call('PUT', 'players/p9', player(), { Cookie })).status, 401);
  assert.equal((await call('PUT', 'me', { name: 'Nam', number: 10, position: 'FW', phone: '0911111111', bio: '' }, { Cookie })).status, 401);
});

test('nút đăng nhập Google chuyển tới đúng trang của Google', async () => {
  const url = new URL((await call('GET', 'auth/google')).headers.get('Location'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://fc.test/api/auth/callback');
});
