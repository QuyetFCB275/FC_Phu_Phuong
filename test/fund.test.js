import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, data, due } from './helpers.js';

test('sửa đợt thu không làm mất người đã đóng', async () => {
  await admin('PUT', 'dues/d1', due());
  assert.equal((await admin('PUT', 'dues/d1/players/p1', { paid: true })).status, 200);
  assert.equal((await admin('PUT', 'dues/d1/players/khong-co', { paid: true })).status, 404);
  assert.equal((await admin('PUT', 'dues/d1', due({ amount: 150000, player_ids: ['p2'] }))).status, 200);
  const d = await data();
  assert.equal(d.dues[0].amount, 150000);
  assert.deepEqual(d.duePlayers.map((x) => [x.player_id, x.paid]).sort(), [['p1', 1], ['p2', 0]]);
});

test('khoản quỹ sai bị từ chối', async () => {
  const bad = [
    ['dues/d1', due({ amount: 0 })], ['dues/d1', due({ player_ids: [] })],
    ['transactions/t1', { date: '2026-12-01', kind: 'x', amount: 1, description: 'a' }],
  ];
  for (const [path, body] of bad) assert.equal((await admin('PUT', path, body)).status, 400, JSON.stringify(body));
});
