import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, env, googleLogin, loginAs } from './helpers.js';

test('nhật ký đăng nhập: ghi cả lần đúng và sai, không lưu mật khẩu đã gõ', async (t) => {
  const headers = { 'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'Test/1.0' };
  await call('POST', 'login', { password: 'sai' }, headers);
  await call('POST', 'login', { password: 'test-password' }, headers);
  await googleLogin(t, 'u1');
  const { logins } = await data();
  assert.deepEqual(logins.map((l) => [l.method, l.ok, l.email]), [['google', 1, 'u1@gmail.com'], ['password', 1, ''], ['password', 0, '']]);
  assert.deepEqual([logins[1].ip, logins[1].user_agent], ['203.0.113.7', 'Test/1.0']);
  assert.equal(JSON.stringify(logins).includes('sai'), false);
});

test('nhật ký đăng nhập: chỉ người có quyền xem mới xem được', async (t) => {
  const member = await loginAs(t, 'u1', { roles: ['member', 'treasurer', 'captain', 'photographer'] });
  const pending = await loginAs(t, 'u2');
  for (const headers of [{}, { Cookie: pending }, { Cookie: member }]) assert.deepEqual((await data(headers)).logins, []);
  const viewer = await loginAs(t, 'u3', { permissions: ['logins.view'] });
  assert.equal((await data({ Cookie: viewer })).logins.length, 3);
});

test('nhật ký đăng nhập: xoá tài khoản vẫn giữ, dòng quá 90 ngày được dọn', async (t) => {
  await googleLogin(t, 'u1');
  assert.equal((await admin('DELETE', 'users/u1')).status, 200);
  assert.equal((await data()).logins[0].email, 'u1@gmail.com');
  await env.DB.prepare('UPDATE logins SET at = at - 91 * 86400').run();
  await call('POST', 'login', { password: 'sai' });
  assert.equal((await data()).logins.length, 1);
});
