import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, env } from './helpers.js';

test('vai trò Khách bị bỏ hết quyền thì khách vẫn mở được web để đăng nhập', async () => {
  await env.DB.prepare("UPDATE roles SET permissions = '[]' WHERE id = 'guest'").run();
  const res = await call('GET', 'data');
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.deepEqual([d.user, d.permissions, d.players, d.matches], [null, [], [], []]);
});
