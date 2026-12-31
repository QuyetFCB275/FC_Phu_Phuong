import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, data, match, stat } from './helpers.js';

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
