import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, env, googleLogin, loginAs, player } from './helpers.js';

const NEW = { player: { name: 'Hùng', number: 9, position: 'DF' } };
const add = async (id, body, headers) => (await (headers ? call('PUT', `users/${id}/player`, body, headers) : admin('PUT', `users/${id}/player`, body))).status;
const account = async (id) => {
  const u = (await data()).users.find((x) => x.id === id);
  return { roles: JSON.parse(u.roles).sort(), player_id: u.player_id };
};

test('đưa người chờ duyệt vào đội: tạo cầu thủ mới, duyệt luôn, tự sửa được hồ sơ ngay', async (t) => {
  const Cookie = await googleLogin(t, 'u1');
  await env.DB.prepare('DELETE FROM changes').run();
  assert.equal(await add('u1', NEW), 200);
  const { roles, player_id: id } = await account('u1');
  assert.deepEqual(roles, ['member']);
  const d = await data();
  assert.equal(d.players.length, 3);
  assert.deepEqual(d.players.find((p) => p.id === id), { id, ...NEW.player, active: 1, bio: '', avatar: null, phone: '' });

  const changes = Object.fromEntries(d.changes.map((c) => [c.what, [JSON.parse(c.before), JSON.parse(c.after)]]));
  assert.deepEqual(Object.keys(changes).sort(), ['cầu thủ', 'tài khoản']);
  assert.deepEqual([changes['cầu thủ'][0], changes['cầu thủ'][1]['Tên']], [null, 'Hùng']);
  assert.deepEqual(changes['tài khoản'], [
    { 'Tài khoản': 'u1@gmail.com', 'Vai trò': [], 'Cầu thủ': null },
    { 'Tài khoản': 'u1@gmail.com', 'Vai trò': ['Thành viên'], 'Cầu thủ': 'Hùng' },
  ]);

  assert.equal((await call('PUT', 'me', { ...player({ name: 'Hùng Còi' }), bio: '' }, { Cookie })).status, 200);
  assert.equal((await data()).players.find((p) => p.id === id).name, 'Hùng Còi');
});

test('gắn với cầu thủ có sẵn thì không tạo người trùng, vai trò cũ được giữ', async (t) => {
  await loginAs(t, 'u1', { roles: ['treasurer', 'photographer'] });
  assert.equal(await add('u1', { player_id: 'p1' }), 200);
  assert.deepEqual(await account('u1'), { roles: ['photographer', 'treasurer'], player_id: 'p1' });
  assert.equal((await data()).players.length, 2);
});

test('chỉ người trong đội bóng tự sửa được hồ sơ', async (t) => {
  const Cookie = await loginAs(t, 'u1', { roles: ['member'] });
  const edit = (headers) => call('PUT', 'me', { ...player({ name: 'Người lạ' }), bio: '' }, headers);
  assert.equal((await edit({})).status, 401, 'khách');
  assert.equal((await edit({ Cookie: await googleLogin(t, 'cho') })).status, 401, 'chờ duyệt');
  const res = await edit({ Cookie });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /người trong đội bóng/);
  assert.ok((await data()).players.every((p) => p.name === 'Nam'));
  await add('u1', { player_id: 'p1' });
  assert.equal((await edit({ Cookie })).status, 200);
});

test('dữ liệu sai thì báo lỗi, không để lại cầu thủ thừa', async (t) => {
  await googleLogin(t, 'u1');
  await loginAs(t, 'u2', { roles: ['member'], playerId: 'p1' });
  assert.equal(await add('khong-co', NEW), 404);
  assert.equal(await add('u2', NEW), 409, 'đã ở trong đội');
  assert.equal(await add('u1', { player_id: 'p1' }), 409, 'cầu thủ đã gắn với người khác');
  assert.equal(await add('u1', { player_id: 'khong-co' }), 409);
  for (const body of [{}, { player_id: null }, { player: {} }, { player: { ...NEW.player, number: 100 } }, { player: { ...NEW.player, position: 'XX' } }]) {
    assert.equal(await add('u1', body), 400, JSON.stringify(body));
  }
  assert.deepEqual(await account('u1'), { roles: [], player_id: null });
  assert.equal((await account('u2')).player_id, 'p1');
  assert.equal((await data()).players.length, 2);
});

test('không leo quyền; thiếu quyền thêm cầu thủ thì chỉ gắn được người có sẵn', async (t) => {
  const Cookie = await loginAs(t, 'duyet', { roles: ['member'], permissions: ['members.view', 'members.edit'] });
  const weak = await loginAs(t, 'yeu', { permissions: ['members.edit'] });
  await loginAs(t, 'sep', { roles: ['admin'] });
  await googleLogin(t, 'moi');
  assert.equal(await add('sep', { player_id: 'p1' }, { Cookie }), 403, 'tài khoản quản lý');
  assert.equal(await add('moi', { player_id: 'p1' }, { Cookie: weak }), 403, 'không trao được vai trò Thành viên khi thiếu quyền của nó');
  assert.equal(await add('moi', NEW, { Cookie }), 401);
  assert.deepEqual([(await account('moi')).roles, (await data()).players.length], [[], 2]);
  assert.equal(await add('moi', { player_id: 'p1' }, { Cookie }), 200);
  assert.deepEqual(await account('moi'), { roles: ['member'], player_id: 'p1' });
});
