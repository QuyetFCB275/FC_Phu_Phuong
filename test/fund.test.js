import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, due, loginAs } from './helpers.js';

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

const transaction = (o) => ({ date: '2026-12-01', kind: 'out', amount: 50000, description: 'Tiền sân', ...o });

test('quyền xem quỹ: khách mặc định không thấy, có fund.view thì thấy nhưng không ghi được', async (t) => {
  await admin('PUT', 'dues/d1', due());
  await admin('PUT', 'transactions/t1', transaction());
  const seen = (d) => [d.dues.length, d.duePlayers.length, d.transactions.length];
  assert.deepEqual(seen(await data({})), [0, 0, 0]);

  const Cookie = await loginAs(t, 'u1', { permissions: ['fund.view'] });
  assert.deepEqual(seen(await data({ Cookie })), [1, 2, 1]);
  const writes = [
    ['PUT', 'dues/d1', due({ amount: 1 })], ['DELETE', 'dues/d1'], ['PUT', 'dues/d1/players/p1', { paid: true }],
    ['PUT', 'transactions/t1', transaction({ amount: 1 })], ['DELETE', 'transactions/t1'],
  ];
  for (const [method, path, body] of writes) {
    assert.equal((await call(method, path, body, { Cookie })).status, 401, `${method} ${path}`);
  }
  const d = await data();
  assert.deepEqual([d.dues[0].amount, d.transactions[0].amount, d.duePlayers.some((x) => x.paid)], [100000, 50000, false]);
});

test('fund.edit thêm, sửa, đánh dấu đã đóng được nhưng không xoá được', async (t) => {
  const Cookie = await loginAs(t, 'u1', { permissions: ['fund.view', 'fund.edit'] });
  const as = async (method, path, body) => (await call(method, path, body, { Cookie })).status;
  assert.equal(await as('PUT', 'dues/d1', due()), 200);
  assert.equal(await as('PUT', 'transactions/t1', transaction()), 200);
  assert.equal(await as('PUT', 'dues/d1/players/p1', { paid: true }), 200);
  assert.equal(await as('DELETE', 'dues/d1'), 401);
  assert.equal(await as('DELETE', 'transactions/t1'), 401);
  const d = await data();
  assert.deepEqual([d.dues.length, d.transactions.length, d.duePlayers.find((x) => x.player_id === 'p1').paid], [1, 1, 1]);
});

test('sửa mục quỹ vừa bị xoá thì báo lỗi, không tạo lại', async () => {
  await admin('PUT', 'dues/d1', due());
  await admin('PUT', 'transactions/t1', transaction());
  assert.equal((await admin('PUT', 'dues/d1?edit', due({ amount: 150000 }))).status, 200);
  assert.equal((await admin('DELETE', 'dues/d1')).status, 200);
  assert.equal((await admin('DELETE', 'transactions/t1')).status, 200);
  assert.equal((await admin('PUT', 'dues/d1?edit', due())).status, 404);
  assert.equal((await admin('PUT', 'transactions/t1?edit', transaction())).status, 404);
  const d = await data();
  assert.deepEqual([d.dues, d.duePlayers, d.transactions], [[], [], []]);
});
