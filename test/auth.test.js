import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, cookie, data, env, fetchWith, googleLogin, player } from './helpers.js';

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
