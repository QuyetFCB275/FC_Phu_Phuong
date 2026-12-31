import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, due, env, googleLogin, key, loginAs, player, register } from './helpers.js';

const save = (id, roles, player_id = null) => admin('PUT', `users/${id}`, { roles, player_id });
const account = async (id) => (await data()).users.find((u) => u.id === id);
const rolesOf = async (id) => JSON.parse((await account(id)).roles).sort();

test('gán nhiều vai trò thì quyền cộng dồn, có hiệu lực ngay với phiên đang mở', async (t) => {
  await admin('PUT', 'dues/d1', due());
  const Cookie = await googleLogin(t, 'u1');
  const status = async (method, path, body) => (await call(method, path, body, { Cookie })).status;
  let d = await data({ Cookie });
  assert.deepEqual([d.user.roles, d.dues, d.users], [[], [], []]);
  assert.ok((await account('u1')).last_seen > 0, 'ghi lại lần cuối vào web');
  assert.equal(await status('PUT', 'dues/d2', due()), 401);

  assert.equal((await save('u1', ['treasurer', 'photographer', 'treasurer'])).status, 200);
  assert.deepEqual(await rolesOf('u1'), ['photographer', 'treasurer'], 'vai trò gửi trùng chỉ tính một lần');
  d = await data({ Cookie });
  assert.equal(d.dues.length, 1);
  for (const p of ['matches.view', 'fund.edit', 'fund.delete', 'alumni.edit']) assert.ok(d.permissions.includes(p), p);
  for (const p of ['matches.edit', 'players.phone', 'members.view']) assert.ok(!d.permissions.includes(p), p);
  assert.equal(await status('PUT', 'dues/d2', due()), 200);

  await save('u1', ['photographer']);
  assert.equal(await status('PUT', 'dues/d3', due()), 401, 'gửi danh sách mới là thay toàn bộ vai trò cũ');
  await save('u1', ['admin']);
  assert.equal(await status('PUT', 'players/p9', player()), 200);
  await googleLogin(t, 'u1');
  assert.deepEqual(await rolesOf('u1'), ['admin'], 'đăng nhập lại không làm mất vai trò');
});

test('bỏ hết vai trò thì về chờ duyệt, xoá tài khoản thì bị đăng xuất', async (t) => {
  const Cookie = await loginAs(t, 'u1', { roles: ['member', 'treasurer'] });
  assert.ok((await data({ Cookie })).permissions.includes('fund.edit'));
  assert.equal((await save('u1', [])).status, 200);
  const d = await data({ Cookie });
  assert.deepEqual([d.user.id, d.user.roles, d.permissions.includes('fund.view')], ['u1', [], false]);
  assert.deepEqual(await rolesOf('u1'), []);

  await save('u1', ['member']);
  assert.equal((await admin('DELETE', 'users/u1')).status, 200);
  assert.equal((await data({ Cookie })).user, null);
  assert.equal(await env.DB.prepare('SELECT count(*) AS n FROM user_roles').first('n'), 0);
});

test('dữ liệu sai thì báo lỗi và không lưu gì', async (t) => {
  await loginAs(t, 'u1', { roles: ['member'], playerId: 'p1' });
  await loginAs(t, 'u2', { roles: ['member'] });
  for (const roles of [undefined, 'admin', ['sếp'], ['guest'], ['member', 'guest'], [null], [['admin']]]) {
    assert.equal((await save('u2', roles)).status, 400, JSON.stringify(roles));
  }
  assert.equal((await save('khong-co', ['member'])).status, 404);
  assert.equal((await save('u2', ['treasurer'], 'p1')).status, 409);
  assert.equal((await save('u2', ['treasurer'], 'khong-co')).status, 409);
  const u2 = await account('u2');
  assert.deepEqual([JSON.parse(u2.roles), u2.player_id], [['member'], null], 'lỗi cầu thủ thì vai trò cũng không đổi');
});

test('người chỉ có quyền thành viên không leo quyền được', async (t) => {
  const Cookie = await loginAs(t, 'u1', { roles: ['member'], permissions: ['members.view', 'members.edit', 'members.delete'] });
  await loginAs(t, 'sep', { roles: ['admin'] });
  await loginAs(t, 'quy', { roles: ['member', 'treasurer'] });
  await googleLogin(t, 'moi');
  const put = async (id, roles) => (await call('PUT', `users/${id}`, { roles }, { Cookie })).status;
  const remove = async (id) => (await call('DELETE', `users/${id}`, undefined, { Cookie })).status;

  assert.equal(await put('moi', ['member']), 200, 'vẫn duyệt được thành viên thường');
  assert.equal(await put('moi', ['member', 'admin']), 403);
  assert.equal(await put('moi', ['treasurer']), 403);
  for (const role of ['admin', 'treasurer']) assert.equal(await put('u1', ['member', 'tam-u1', role]), 403, `tự nhận ${role}`);
  for (const roles of [[], ['member'], ['admin']]) assert.equal(await put('sep', roles), 403, `sửa quản lý thành ${roles}`);
  assert.equal(await put('quy', ['member']), 403, 'không bỏ được vai trò có quyền mình không có');
  assert.equal(await remove('sep'), 403);
  assert.equal(await remove('quy'), 403);

  assert.deepEqual(await rolesOf('moi'), ['member']);
  assert.deepEqual(await rolesOf('u1'), ['member', 'tam-u1']);
  assert.deepEqual(await rolesOf('sep'), ['admin']);
  assert.deepEqual(await rolesOf('quy'), ['member', 'treasurer']);
  assert.equal(await remove('moi'), 200);
});

test('xem, sửa, xoá tài khoản là ba quyền riêng', async (t) => {
  await googleLogin(t, 'moi');
  const viewer = await loginAs(t, 'u1', { permissions: ['members.view'] });
  const member = await loginAs(t, 'u2', { roles: ['member'] });
  assert.equal((await data({ Cookie: viewer })).users.length, 3);
  for (const Cookie of ['', member]) assert.deepEqual((await data({ Cookie })).users, []);
  for (const Cookie of ['', member, viewer]) {
    assert.equal((await call('PUT', 'users/moi', { roles: [] }, { Cookie })).status, 401);
    assert.equal((await call('DELETE', 'users/moi', undefined, { Cookie })).status, 401);
  }
});

test('lịch sử ghi tên vai trò và tên cầu thủ', async (t) => {
  await googleLogin(t, 'u1');
  await save('u1', ['treasurer', 'member'], 'p1');
  const change = (await data()).changes.find((c) => c.what === 'tài khoản');
  assert.deepEqual(JSON.parse(change.before), { 'Tài khoản': 'u1@gmail.com', 'Vai trò': [], 'Cầu thủ': null });
  assert.deepEqual(JSON.parse(change.after), { 'Tài khoản': 'u1@gmail.com', 'Vai trò': ['Thành viên', 'Thủ quỹ'], 'Cầu thủ': 'Nam' });
});

test('xoá cầu thủ thì tài khoản chỉ mất liên kết', async (t) => {
  await loginAs(t, 'u1', { roles: ['member'], playerId: 'p1' });
  assert.equal((await admin('DELETE', 'players/p1')).status, 200);
  const u1 = await account('u1');
  assert.deepEqual([JSON.parse(u1.roles), u1.player_id], [['member'], null]);
});

const reset = async (id, headers, secret = key('b')) => (await call('PUT', `users/${id}/password`, { key: secret }, headers)).status;
const phoneLogin = async (phone, secret) => (await call('POST', 'login/phone', { phone, key: secret })).status;

test('quản lý đặt lại mật khẩu: phiên cũ mất, mật khẩu cũ hỏng, có trong lịch sử', async (t) => {
  const { Cookie, id } = await register('0912345678');
  await env.DB.prepare('UPDATE users SET password_at = 0 WHERE id = ?').bind(id).run();
  await googleLogin(t, 'u1');
  const manager = await loginAs(t, 'sep', { roles: ['admin'] });
  assert.equal(await reset(id, { Cookie: manager }, 'ngan'), 400);
  assert.equal(await reset('khong-co', { Cookie: manager }), 404);
  assert.equal(await reset('u1', { Cookie: manager }), 400, 'tài khoản Google');
  assert.equal((await data({ Cookie })).user.id, id);

  assert.equal(await reset(id, { Cookie: manager }), 200);
  assert.equal((await data({ Cookie })).user, null);
  assert.deepEqual([await phoneLogin('0912345678', key('a')), await phoneLogin('0912345678', key('b'))], [401, 200]);
  const [entry] = (await data()).changes;
  assert.deepEqual([entry.what, entry.item_id, entry.email], ['mật khẩu', id, 'sep@gmail.com']);
  assert.match(JSON.parse(entry.after)['Mật khẩu'], /^đặt lúc \d\d:\d\d:\d\d \d\d\/\d\d\/\d{4}$/);
});

test('không đặt lại được mật khẩu của người có quyền cao hơn mình', async (t) => {
  const boss = await register('0912345678');
  const newcomer = await register('0912345679');
  await env.DB.prepare("INSERT INTO user_roles VALUES (?, 'admin')").bind(boss.id).run();
  const Cookie = await loginAs(t, 'u1', { roles: ['member'], permissions: ['members.view', 'members.edit'] });
  assert.equal(await reset(boss.id, { Cookie }), 403);
  assert.equal(await phoneLogin('0912345678', key('a')), 200);
  assert.equal(await reset(newcomer.id, { Cookie }), 200);
});

test('không ai nhận được khoá mật khẩu; lịch sử không có số điện thoại đầy đủ', async () => {
  const { Cookie, id } = await register('0912345678');
  assert.equal((await save(id, ['member'], 'p1')).status, 200);
  const all = await data();
  assert.deepEqual(Object.keys(all.users[0]).sort(), ['email', 'id', 'last_seen', 'name', 'phone', 'player_id', 'roles']);
  const { password_hash: hash } = await env.DB.prepare('SELECT password_hash FROM users').first();
  assert.notEqual(hash, key('a'), 'không lưu nguyên khoá');
  for (const d of [all, await data({ Cookie }), await data({})]) {
    const body = JSON.stringify(d);
    for (const secret of [hash, key('a'), 'password_hash']) assert.equal(body.includes(secret), false);
  }
  const change = all.changes.find((c) => c.what === 'tài khoản');
  assert.equal(JSON.parse(change.after)['Tài khoản'], 'Đỗ Bình, số …678');
  assert.equal(JSON.stringify([all.changes, all.logins]).includes('0912345678'), false);
});
