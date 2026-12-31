import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, data, match, player, stat } from './helpers.js';

test('sửa cầu thủ, cho nghỉ thì rời đội hình', async () => {
  const spots = [{ player_id: 'p1', x: 50, y: 90 }, { player_id: 'p2', x: 50, y: 20 }];
  assert.equal((await admin('PUT', 'lineup', spots)).status, 200);
  assert.deepEqual((await data()).lineup, spots);
  assert.equal((await admin('PUT', 'players/p1', player({ name: 'Hùng', number: null, active: false }))).status, 200);
  const d = await data();
  assert.deepEqual(d.lineup.map((s) => s.player_id), ['p2']);
  assert.equal(d.players.find((p) => p.id === 'p1').name, 'Hùng');
});

test('cầu thủ chưa rõ vị trí và số áo vẫn lưu được', async () => {
  assert.equal((await admin('PUT', 'players/p3', player({ number: null, position: '', phone: '' }))).status, 200);
  assert.equal((await data()).players.find((p) => p.id === 'p3').position, '');
});

test('không xoá được cầu thủ đã có dữ liệu', async () => {
  await admin('PUT', 'matches/m1', match({ stats: [stat()] }));
  assert.equal((await admin('DELETE', 'players/p1')).status, 409);
  assert.equal((await admin('DELETE', 'players/p2')).status, 200);
  assert.deepEqual((await data()).players.map((p) => p.id), ['p1']);
});

test('cầu thủ và đội hình sai bị từ chối', async () => {
  const bad = [
    ['players/p9', player({ name: ' ' })], ['players/p9', player({ position: 'XX' })], ['players/p9', player({ number: 100 })],
    ['lineup', [{ player_id: 'p1', x: 101, y: 0 }]], ['lineup', {}],
  ];
  for (const [path, body] of bad) assert.equal((await admin('PUT', path, body)).status, 400, JSON.stringify(body));
});
