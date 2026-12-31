import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, avatar, call, data, env, loginAs, match, player, stat } from './helpers.js';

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
  assert.equal((await call('PUT', 'me', player({ phone: '0911' }), { Cookie })).status, 200);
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

const playerData = async (id, headers) => (await data(headers)).players.find((p) => p.id === id);

test('tự sửa hồ sơ: đủ thông tin, chỉ của mình, chỉ khi đã duyệt và đã gắn cầu thủ', async (t) => {
  const mine = { name: 'Nam Còi', number: 7, position: 'GK', phone: '0911', bio: 'Thuận chân trái\nHay cười' };
  const Cookie = await loginAs(t, 'u1', { playerId: 'p1' });
  const save = async (body, headers = { Cookie }) => (await call('PUT', 'me', body, headers)).status;
  assert.equal(await save(mine, {}), 401, 'khách');
  assert.equal(await save(mine), 401, 'chưa duyệt');
  assert.deepEqual((await data({ Cookie })).me, []);
  assert.equal(await save(mine, { Cookie: await loginAs(t, 'u2', { roles: ['member'] }) }), 400, 'chưa gắn cầu thủ');

  await env.DB.prepare("INSERT INTO user_roles VALUES ('u1', 'member')").run();
  // Gửi thêm id hay trạng thái cũng không có tác dụng.
  assert.equal(await save({ ...mine, id: 'p2', active: false }), 200);
  assert.deepEqual(await playerData('p1'), { id: 'p1', ...mine, active: 1, avatar: null });
  assert.equal((await playerData('p2')).name, 'Nam');
  const d = await data({ Cookie });
  assert.deepEqual(d.me, [{ phone: '0911', bio: mine.bio, avatar: null }]);
  assert.equal(d.players.some((p) => 'phone' in p), false);
  for (const bad of [{ name: ' ' }, { number: 100 }, { position: 'XX' }, { phone: '0'.repeat(21) }, { bio: 'a'.repeat(501) }]) {
    assert.equal(await save({ ...mine, ...bad }), 400, JSON.stringify(bad));
  }
  assert.equal((await playerData('p1')).name, 'Nam Còi');
});

test('quản lý lưu biểu mẫu cũ thì giữ mô tả đang có, sửa ô mô tả thì đổi', async () => {
  await admin('PUT', 'players/p1?edit', player({ bio: 'Mới' }));
  await admin('PUT', 'players/p1?edit', player());
  assert.equal((await playerData('p1')).bio, 'Mới');
  await admin('PUT', 'players/p1?edit', player({ bio: '' }));
  assert.equal((await playerData('p1')).bio, '');
});

test('ảnh đại diện: đổi, bỏ, xoá cầu thủ thì ảnh cũ mất hẳn', async (t) => {
  const Cookie = await loginAs(t, 'u1', { roles: ['member'], playerId: 'p1' });
  const mine = async (method, id, body) => (await call(method, `players/${id}/avatar`, body, { Cookie })).status;
  const stored = async () => (await env.PHOTOS.list({ prefix: 'avatar-' })).keys.length;
  const open = (id, version) => call('GET', `players/${id}/avatar/${version}`);
  const before = await stored();

  assert.equal(await mine('PUT', 'p2', avatar()), 401, 'ảnh của người khác');
  assert.equal(await mine('DELETE', 'p2'), 401);
  assert.equal(await mine('PUT', 'p1', avatar()), 200);
  const first = (await playerData('p1', {})).avatar;
  const res = await open('p1', first);
  assert.deepEqual([res.status, res.headers.get('Content-Type'), (await res.arrayBuffer()).byteLength], [200, 'image/jpeg', 53]);
  assert.equal((await open('p2', first)).status, 404);

  assert.equal(await mine('PUT', 'p1', avatar()), 200);
  const second = (await playerData('p1')).avatar;
  assert.notEqual(second, first);
  assert.equal((await open('p1', first)).status, 404);
  const change = (await data()).changes[0];
  assert.match(JSON.parse(change.after)['Ảnh đại diện'], /^ảnh .{4}$/);
  assert.equal(change.email, 'u1@gmail.com');

  assert.equal(await mine('DELETE', 'p1'), 200);
  assert.equal((await playerData('p1')).avatar, null);
  assert.equal((await open('p1', second)).status, 404);

  assert.equal((await admin('PUT', 'players/p2/avatar', avatar())).status, 200);
  const other = (await playerData('p2')).avatar;
  await admin('PUT', 'matches/m1', match({ stats: [stat({ player_id: 'p2' })] }));
  assert.equal((await admin('DELETE', 'players/p2')).status, 409);
  assert.equal((await open('p2', other)).status, 200, 'xoá không được thì ảnh còn nguyên');
  await admin('DELETE', 'matches/m1');
  assert.equal((await admin('DELETE', 'players/p2')).status, 200);
  assert.equal((await open('p2', other)).status, 404);
  assert.equal(await stored(), before);
});

test('ảnh đại diện sai bị từ chối, ảnh cũ còn nguyên', async () => {
  await admin('PUT', 'players/p1/avatar', avatar());
  const old = (await playerData('p1')).avatar;
  for (const [body, status] of [[avatar(new Blob(['<svg>'])), 400], [avatar('chữ'), 400], [{ a: 1 }, 400], [avatar(new Blob([new Uint8Array(300_001)])), 413]]) {
    assert.equal((await admin('PUT', 'players/p1/avatar', body)).status, status);
  }
  assert.equal((await admin('PUT', 'players/khong-co/avatar', avatar())).status, 404);
  assert.equal((await playerData('p1')).avatar, old);
  assert.equal((await call('GET', `players/p1/avatar/${old}`)).status, 200);
});

test('thiếu quyền xem cầu thủ thì không nhận được ảnh và mô tả', async (t) => {
  await admin('PUT', 'players/p1/avatar', avatar());
  await env.DB.prepare("UPDATE roles SET permissions = '[\"stats.view\"]' WHERE id = 'guest'").run();
  const p = await playerData('p1', {});
  assert.deepEqual(Object.keys(p), ['id', 'name', 'number', 'position', 'active']);
  assert.equal((await call('GET', `players/p1/avatar/${(await playerData('p1')).avatar}`)).status, 401);
});
