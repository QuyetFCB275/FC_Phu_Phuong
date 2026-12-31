import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERMISSIONS } from '../public/js/lib/permissions.js';
import { admin, call, data, due, env, loginAs } from './helpers.js';

const role = (o) => ({ name: 'Trợ lý', permissions: ['fund.view'], ...o });
const roleOf = async (id) => {
  const found = (await data()).roles.find((r) => r.id === id);
  return found && { ...found, permissions: JSON.parse(found.permissions) };
};
// Gọi API rồi kiểm tra mã trả về. send là admin hoặc hàm gọi bằng tài khoản khác.
const expect = async (status, send, ...args) => {
  const res = await send(...args);
  assert.equal(res.status, status, args.slice(0, 2).join(' '));
  return (await res.json()).error;
};
const as = (Cookie) => (method, path, body) => call(method, path, body, { Cookie });

test('vai trò: thêm, sửa, xoá; tự kèm quyền xem, xoá kèm sửa, và xếp theo thứ tự cố định', async () => {
  await expect(200, admin, 'PUT', 'roles/r1', role({ name: '  Trợ lý ', permissions: ['fund.edit', 'matches.delete', 'fund.edit'] }));
  assert.deepEqual(await roleOf('r1'), { id: 'r1', name: 'Trợ lý', permissions: ['matches.view', 'matches.edit', 'matches.delete', 'fund.view', 'fund.edit'] });
  await expect(200, admin, 'PUT', 'roles/r1?edit', role({ name: 'TRỢ LÝ', permissions: [] }));
  assert.deepEqual(await roleOf('r1'), { id: 'r1', name: 'TRỢ LÝ', permissions: [] });
  await expect(200, admin, 'DELETE', 'roles/r1');
  assert.equal(await roleOf('r1'), undefined);
  await expect(404, admin, 'PUT', 'roles/r1?edit', role());
  assert.equal(await roleOf('r1'), undefined);
});

test('vai trò: dữ liệu sai thì báo lỗi', async () => {
  for (const body of [
    role({ name: ' ' }), role({ name: 'a'.repeat(41) }), role({ permissions: undefined }), role({ permissions: 'fund.view' }),
    role({ permissions: ['fund.bay'] }), role({ permissions: [null] }),
  ]) await expect(400, admin, 'PUT', 'roles/r1', body);
  await expect(200, admin, 'PUT', 'roles/r1', role({ name: 'a'.repeat(40) }));
  for (const name of ['Thủ quỹ', 'thủ QUỸ', 'Thủ quỹ'.normalize('NFD')]) await expect(409, admin, 'PUT', 'roles/r2', role({ name }));
  assert.equal((await data()).roles.length, 7);
});

test('vai trò có sẵn: Quản lý không sửa được, Khách chỉ có quyền xem, ba vai trò không xoá được', async () => {
  assert.match(await expect(400, admin, 'PUT', 'roles/admin', role({ name: 'Quản lý' })), /luôn có mọi quyền/);
  await expect(400, admin, 'PUT', 'roles/guest', role({ name: 'Người lạ' }));
  for (const p of ['fund.edit', 'players.phone', 'members.view']) {
    await expect(400, admin, 'PUT', 'roles/guest', role({ name: 'Khách', permissions: [p] }));
  }
  for (const id of ['admin', 'guest', 'member']) await expect(400, admin, 'DELETE', `roles/${id}`);
  assert.equal((await data()).roles.length, 6);

  await admin('PUT', 'dues/d1', due());
  assert.equal((await data({})).dues.length, 0);
  await expect(200, admin, 'PUT', 'roles/guest', role({ name: 'Khách' }));
  const guest = await data({});
  assert.deepEqual([guest.permissions, guest.dues.length], [['fund.view'], 1]);
});

test('vai trò đang gán cho ai đó thì không xoá được', async (t) => {
  await loginAs(t, 'u1', { roles: ['treasurer'] });
  assert.match(await expect(409, admin, 'DELETE', 'roles/treasurer'), /gỡ khỏi mọi người/);
  assert.ok(await roleOf('treasurer'));
  await env.DB.prepare('DELETE FROM user_roles').run();
  await expect(200, admin, 'DELETE', 'roles/treasurer');
});

test('đổi quyền của vai trò thì người đang đăng nhập bị ảnh hưởng ngay, quyền các vai trò được cộng dồn', async (t) => {
  await expect(200, admin, 'PUT', 'roles/r1', role({ permissions: ['fund.edit'] }));
  const Cookie = await loginAs(t, 'u1', { roles: ['photographer', 'r1'] });
  const { permissions } = await data({ Cookie });
  for (const p of ['players.view', 'alumni.delete', 'fund.edit']) assert.ok(permissions.includes(p), p);
  await expect(200, as(Cookie), 'PUT', 'dues/d1', due());

  await expect(200, admin, 'PUT', 'roles/r1', role({ permissions: ['matches.view'] }));
  await expect(401, as(Cookie), 'PUT', 'dues/d1', due());
  const after = await data({ Cookie });
  assert.deepEqual([after.permissions.includes('fund.view'), after.dues], [false, []]);
});

test('chặn leo quyền: không thêm, sửa, xoá được quyền mà mình không có', async (t) => {
  const send = as(await loginAs(t, 'u1', { permissions: ['roles.view', 'roles.edit', 'roles.delete', 'fund.view'] }));
  await expect(200, send, 'PUT', 'roles/r1', role());
  await expect(403, send, 'PUT', 'roles/r1', role({ permissions: ['fund.edit'] }));
  await expect(403, send, 'PUT', 'roles/r2', role({ name: 'Khác', permissions: ['members.edit'] }));
  await expect(403, send, 'PUT', 'roles/tam-u1', role({ name: 'Của tôi', permissions: PERMISSIONS }));
  await expect(403, send, 'PUT', 'roles/treasurer', role({ name: 'Thủ quỹ', permissions: [] }));
  await expect(403, send, 'DELETE', 'roles/treasurer');
  assert.deepEqual((await roleOf('treasurer')).permissions, ['fund.view', 'fund.edit', 'fund.delete']);
  assert.deepEqual((await roleOf('r1')).permissions, ['fund.view']);
  await expect(200, send, 'DELETE', 'roles/r1');
});

test('không có quyền thì không sửa, xoá được vai trò; danh sách vai trò chỉ người cần mới thấy', async (t) => {
  await admin('PUT', 'roles/r1', role());
  const member = await loginAs(t, 'u1', { roles: ['member'] });
  const viewer = await loginAs(t, 'u2', { permissions: ['roles.view'] });
  const approver = await loginAs(t, 'u3', { permissions: ['members.view'] });
  const editor = await loginAs(t, 'u4', { permissions: ['roles.edit', 'fund.view'] });
  for (const Cookie of ['', member, viewer, approver]) {
    await expect(401, as(Cookie), 'PUT', 'roles/r1', role());
    await expect(401, as(Cookie), 'DELETE', 'roles/r1');
  }
  await expect(401, as(editor), 'DELETE', 'roles/r1');
  for (const Cookie of ['', member]) assert.deepEqual((await data({ Cookie })).roles, []);
  for (const Cookie of [viewer, approver]) assert.ok((await data({ Cookie })).roles.length > 6);
});

test('quyền rác trong database bị bỏ qua, vai trò vẫn sửa và xoá được', async (t) => {
  await env.DB.prepare(`UPDATE roles SET permissions = '["players.view","cu.view",null,7]' WHERE id IN ('guest', 'captain', 'photographer')`).run();
  assert.deepEqual((await data({})).permissions, ['players.view']);
  const Cookie = await loginAs(t, 'u1', { roles: ['captain'] });
  assert.deepEqual((await data({ Cookie })).permissions, ['players.view']);
  await expect(200, admin, 'PUT', 'roles/captain?edit', role({ name: 'Đội trưởng', permissions: ['lineup.edit'] }));
  assert.deepEqual((await roleOf('captain')).permissions, ['lineup.view', 'lineup.edit']);
  await expect(200, admin, 'DELETE', 'roles/photographer');
});

test('lịch sử vai trò: ghi tên và quyền trước, sau; lưu không đổi gì hoặc bị chặn thì không ghi', async () => {
  await env.DB.prepare('DELETE FROM changes').run();
  await admin('PUT', 'roles/r1', role());
  await admin('PUT', 'roles/r1', role());
  await admin('PUT', 'roles/r1', role({ permissions: ['fund.edit'] }));
  await admin('PUT', 'roles/admin', role());
  await admin('DELETE', 'roles/r1');
  await admin('DELETE', 'roles/r1');
  const first = { 'Tên vai trò': 'Trợ lý', 'Quyền': ['fund.view'] };
  const second = { ...first, 'Quyền': ['fund.view', 'fund.edit'] };
  assert.deepEqual((await data()).changes.map((c) => [c.what, c.item_id, JSON.parse(c.before), JSON.parse(c.after)]), [
    ['vai trò', 'r1', second, null], ['vai trò', 'r1', first, second], ['vai trò', 'r1', null, first],
  ]);
});
