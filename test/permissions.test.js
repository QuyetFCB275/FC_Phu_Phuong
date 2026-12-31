import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, due, event, googleLogin, match, photo, player } from './helpers.js';

test('không phải quản lý thì không ghi được gì', async (t) => {
  const writes = [
    ['PUT', 'players/p1', player()], ['DELETE', 'players/p1'], ['PUT', 'lineup', []],
    ['PUT', 'matches/m1', match()], ['DELETE', 'matches/m1'], ['PUT', 'dues/d1', due()], ['DELETE', 'dues/d1'],
    ['PUT', 'dues/d1/players/p1', { paid: true }], ['PUT', 'transactions/t1', {}], ['DELETE', 'transactions/t1'],
    ['PUT', 'events/e1', event()], ['DELETE', 'events/e1'], ['PUT', 'photos/a1', photo()], ['DELETE', 'photos/a1'],
    ['PUT', 'users/u1', { role: 'admin' }], ['DELETE', 'users/u1'], ['PUT', 'users/u1', { role: 'member', player_id: 'p1' }],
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

test('đăng nhập Google: người mới chờ duyệt, được duyệt rồi mới xem được quỹ', async (t) => {
  const url = new URL((await call('GET', 'auth/google')).headers.get('Location'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://fc.test/api/auth/callback');

  await admin('PUT', 'dues/d1', due());
  const Cookie = await googleLogin(t, 'u1');
  let d = await data({ Cookie });
  assert.deepEqual(d.user, { id: 'u1', name: 'Đỗ u1', email: 'u1@gmail.com', role: 'pending', player_id: null, areas: [] });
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

test('gắn tài khoản với cầu thủ: mỗi cầu thủ một tài khoản, xoá cầu thủ thì chỉ mất liên kết', async (t) => {
  await googleLogin(t, 'u1');
  await googleLogin(t, 'u2');
  assert.equal((await admin('PUT', 'users/u1', { role: 'member', player_id: 'p1' })).status, 200);
  assert.equal((await admin('PUT', 'users/u2', { role: 'member', player_id: 'p1' })).status, 409);
  assert.equal((await admin('PUT', 'users/u2', { role: 'member', player_id: 'khong-co' })).status, 409);
  assert.equal((await admin('DELETE', 'players/p1')).status, 200);
  const u1 = (await data()).users.find((u) => u.id === 'u1');
  assert.deepEqual([u1.role, u1.player_id], ['member', null]);
});

test('tự sửa số điện thoại: chỉ của mình, chỉ khi đã duyệt và đã gắn cầu thủ', async (t) => {
  const Cookie = await googleLogin(t, 'u1');
  const save = (phone, headers = { Cookie }) => call('PUT', 'me/phone', { phone }, headers);
  assert.equal((await save('0911', {})).status, 401);
  await admin('PUT', 'users/u1', { role: 'pending', player_id: 'p1' });
  assert.equal((await save('0911')).status, 401);
  assert.deepEqual((await data({ Cookie })).me, []);
  await admin('PUT', 'users/u1', { role: 'member' });
  assert.equal((await save('0911')).status, 400);
  await admin('PUT', 'users/u1', { role: 'member', player_id: 'p1' });
  assert.equal((await save('0911')).status, 200);
  assert.equal((await save('0'.repeat(21))).status, 400);
  const d = await data({ Cookie });
  assert.deepEqual(d.me, [{ phone: '0911' }]);
  assert.equal('phone' in d.players[0], false);
  assert.deepEqual((await data()).players.map((p) => [p.id, p.phone]).sort(), [['p1', '0911'], ['p2', '0900000000']]);
});
