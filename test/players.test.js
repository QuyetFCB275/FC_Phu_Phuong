import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, loginAs, match, player, stat } from './helpers.js';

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

const phoneOf = async (id) => (await data()).players.find((p) => p.id === id).phone;

test('sửa cầu thủ mà không gửi số điện thoại thì giữ số đang có', async (t) => {
  const Cookie = await loginAs(t, 'nam', { roles: ['member'], playerId: 'p1' });
  assert.equal((await call('PUT', 'me/phone', { phone: '0911' }, { Cookie })).status, 200);
  assert.equal((await admin('PUT', 'players/p1?edit', player({ name: 'Hùng', phone: undefined }))).status, 200);
  assert.equal((await data()).players.find((p) => p.id === 'p1').name, 'Hùng');
  assert.equal(await phoneOf('p1'), '0911');
  await admin('PUT', 'players/p1?edit', player({ phone: '0922' }));
  assert.equal(await phoneOf('p1'), '0922');
  await admin('PUT', 'players/p1?edit', player({ phone: '' }));
  assert.equal(await phoneOf('p1'), '');
});

test('có quyền sửa cầu thủ nhưng không có quyền xem số thì không đổi được số', async (t) => {
  const Cookie = await loginAs(t, 'nam', { permissions: ['players.view', 'players.edit'] });
  const put = async (id, body) => assert.equal((await call('PUT', `players/${id}`, body, { Cookie })).status, 200);
  await put('p1', player({ name: 'Hùng', phone: '0911' }));
  await put('p3', player({ phone: '0911' }));
  await put('p4', player({ phone: undefined }));
  assert.deepEqual([await phoneOf('p1'), await phoneOf('p3'), await phoneOf('p4')], ['0900000000', '', '']);
  const seen = (await data({ Cookie })).players;
  assert.equal(seen.find((p) => p.id === 'p1').name, 'Hùng');
  assert.equal(seen.some((p) => 'phone' in p), false);
  assert.equal((await call('DELETE', 'players/p3', undefined, { Cookie })).status, 401);
  assert.equal((await data()).players.length, 4);
});

test('có quyền xếp đội hình thì không sửa được cầu thủ', async (t) => {
  const Cookie = await loginAs(t, 'nam', { permissions: ['lineup.view', 'lineup.edit'] });
  const spots = [{ player_id: 'p1', x: 50, y: 90 }];
  assert.equal((await call('PUT', 'lineup', spots, { Cookie })).status, 200);
  assert.deepEqual((await data()).lineup, spots);
  assert.equal((await call('PUT', 'players/p1', player({ name: 'Hùng' }), { Cookie })).status, 401);
  assert.equal((await call('DELETE', 'players/p2', undefined, { Cookie })).status, 401);
  assert.deepEqual((await data()).players.map((p) => p.name), ['Nam', 'Nam']);
});

test('lưu đội hình từ bản cũ thì bỏ người đã nghỉ, báo lỗi nếu có người đã bị xoá', async () => {
  const spots = [{ player_id: 'p1', x: 50, y: 90 }, { player_id: 'p2', x: 50, y: 20 }];
  await admin('PUT', 'players/p1', player({ active: false }));
  assert.equal((await admin('PUT', 'lineup', spots)).status, 200);
  assert.deepEqual((await data()).lineup, [spots[1]]);
  await admin('DELETE', 'players/p1');
  assert.equal((await admin('PUT', 'lineup', spots)).status, 409);
  assert.deepEqual((await data()).lineup, [spots[1]]);
});

test('sửa cầu thủ vừa bị xoá thì báo lỗi, không tạo lại', async () => {
  await admin('DELETE', 'players/p1');
  assert.equal((await admin('PUT', 'players/p1?edit', player())).status, 404);
  assert.deepEqual((await data()).players.map((p) => p.id), ['p2']);
});
