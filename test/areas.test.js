import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, due, env, event, googleLogin, match, photo, player } from './helpers.js';

const WRITES = {
  fund: [
    ['PUT', 'dues/d1', due()], ['PUT', 'dues/d1/players/p1', { paid: true }], ['DELETE', 'dues/d1'],
    ['PUT', 'transactions/t1', { date: '2026-12-01', kind: 'out', amount: 1000, description: 'Sân' }], ['DELETE', 'transactions/t1'],
  ],
  team: [
    ['PUT', 'matches/m1', match()], ['DELETE', 'matches/m1'], ['PUT', 'lineup', [{ player_id: 'p1', x: 50, y: 50 }]],
  ],
  photos: [
    ['PUT', 'events/e1', event()], ['PUT', 'photos/a1', photo()], ['DELETE', 'photos/a1'], ['DELETE', 'events/e1'],
  ],
  admin: [
    ['PUT', 'players/p9', player()], ['DELETE', 'players/p2'], ['PUT', 'users/u1', { role: 'admin' }], ['DELETE', 'users/u1'],
  ],
};

// Đăng nhập bằng một tài khoản mới với quyền và việc phụ trách cho trước.
async function loginAs(t, role, areas) {
  const Cookie = await googleLogin(t, 'u1');
  await env.DB.prepare('UPDATE users SET role = ?, areas = ? WHERE id = ?').bind(role, JSON.stringify(areas), 'u1').run();
  return Cookie;
}

async function assertWrites(Cookie, allowed) {
  for (const [area, writes] of Object.entries(WRITES)) {
    for (const [method, path, body] of writes) {
      const { status } = await call(method, path, body, { Cookie });
      assert.equal(status, allowed.includes(area) ? 200 : 401, `${allowed} ${method} ${path}`);
    }
  }
}

test('người phụ trách chỉ ghi được đúng việc của mình', async (t) => {
  for (const areas of [['fund'], ['team'], ['photos'], ['fund', 'photos'], []]) {
    const Cookie = await loginAs(t, 'member', areas);
    await assertWrites(Cookie, areas);
    const { can } = await data({ Cookie });
    assert.deepEqual(can, { fund: areas.includes('fund'), team: areas.includes('team'), photos: areas.includes('photos') });
  }
});

test('người phụ trách mọi việc vẫn không xem được dữ liệu của quản lý', async (t) => {
  const Cookie = await loginAs(t, 'member', ['fund', 'team', 'photos']);
  const d = await data({ Cookie });
  assert.deepEqual([d.admin, 'phone' in d.players[0], d.users, d.logins], [false, false, [], []]);
  assert.deepEqual(d.user.areas, ['fund', 'team', 'photos']);
});

test('chuyển về chờ duyệt thì mất việc phụ trách', async (t) => {
  const Cookie = await loginAs(t, 'pending', ['fund', 'team', 'photos']);
  await assertWrites(Cookie, []);
  assert.deepEqual((await data({ Cookie })).can, { fund: false, team: false, photos: false });
});

test('quản lý làm được mọi việc mà không cần phân công, khách thì không', async () => {
  assert.deepEqual((await data()).can, { fund: true, team: true, photos: true });
  assert.deepEqual((await data({})).can, { fund: false, team: false, photos: false });
  for (const [method, path, body] of [...WRITES.fund, ...WRITES.team, ...WRITES.photos]) {
    assert.equal((await admin(method, path, body)).status, 200, `${method} ${path}`);
  }
});

test('quản lý giao việc qua trang Thành viên', async (t) => {
  const Cookie = await googleLogin(t, 'u1');
  const save = (body) => admin('PUT', 'users/u1', body);
  assert.equal((await save({ role: 'member', areas: ['photos', 'fund', 'fund'] })).status, 200);
  assert.deepEqual((await data({ Cookie })).user.areas, ['fund', 'photos']);
  for (const areas of [['admin'], 'fund']) assert.equal((await save({ role: 'member', areas })).status, 400);
  assert.equal((await call('PUT', 'users/u1', { role: 'admin', areas: [] }, { Cookie })).status, 401);
  await save({ role: 'pending', areas: ['fund'] });
  await save({ role: 'member' });
  assert.deepEqual((await data({ Cookie })).user.areas, [], 'về chờ duyệt thì mất việc phụ trách');
});
