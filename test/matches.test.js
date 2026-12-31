import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, loginAs, match, stat } from './helpers.js';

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

test('trận đấu sai bị từ chối', async () => {
  const bad = [
    ['matches/m1', match({ date: '2026-02-30' })], ['matches/m1', match({ date: 'abc' })],
    ['matches/m1', match({ goals_for: 1 })], ['matches/m1', match({ goals_for: 1.5 })],
  ];
  for (const [path, body] of bad) assert.equal((await admin('PUT', path, body)).status, 400, JSON.stringify(body));
});

test('mỗi quyền Kết quả chỉ làm được đúng việc của nó', async (t) => {
  await admin('PUT', 'matches/m1', match());
  const as = async (sub, permissions) => {
    const Cookie = await loginAs(t, sub, { permissions });
    return async (method, path, body) => (await call(method, path, body, { Cookie })).status;
  };

  const viewer = await as('xem', ['matches.view']);
  assert.equal(await viewer('PUT', 'matches/m2', match()), 401);
  assert.equal(await viewer('PUT', 'matches/m1?edit', match({ opponent: 'Khác' })), 401);
  assert.equal(await viewer('DELETE', 'matches/m1'), 401);

  const editor = await as('sua', ['matches.view', 'matches.edit']);
  assert.equal(await editor('PUT', 'matches/m1?edit', match({ opponent: 'FC Mới' })), 200);
  assert.equal(await editor('DELETE', 'matches/m1'), 401);

  const remover = await as('xoa', ['matches.view', 'matches.delete']);
  assert.equal(await remover('PUT', 'matches/m1?edit', match({ opponent: 'Khác' })), 401);
  assert.deepEqual((await data()).matches.map((m) => m.opponent), ['FC Mới']);
  assert.equal(await remover('DELETE', 'matches/m1'), 200);
  assert.equal((await data()).matches.length, 0);
});

test('sửa trận đã bị xoá thì báo lỗi, không tạo lại', async () => {
  await admin('PUT', 'matches/m1', match());
  await admin('DELETE', 'matches/m1');
  assert.equal((await admin('PUT', 'matches/m1?edit', match())).status, 404);
  const d = await data();
  assert.deepEqual([d.matches, d.stats], [[], []]);
});
