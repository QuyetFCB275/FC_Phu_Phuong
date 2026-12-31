import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, env, event, jpeg, loginAs, photo } from './helpers.js';

test('album ảnh: tải lên, thành viên xem được, xoá', async (t) => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'events/e2', event({ title: 'Sinh nhật đội' }));
  assert.equal((await admin('PUT', 'photos/a1', photo())).status, 200);
  assert.equal((await admin('PUT', 'photos/a2', photo({ event_id: 'e2' }))).status, 200);
  const waiting = await loginAs(t, 'cho-duyet');
  for (const headers of [{}, { Cookie: waiting }]) {
    assert.deepEqual((await data(headers)).photos, []);
    assert.equal((await call('GET', 'photos/a1/full', undefined, headers)).status, 401);
  }
  const Cookie = await loginAs(t, 'u1', { roles: ['member'] });
  assert.deepEqual((await data({ Cookie })).photos, [{ id: 'a1', event_id: 'e1' }, { id: 'a2', event_id: 'e2' }]);
  const res = await call('GET', 'photos/a1/full', undefined, { Cookie });
  assert.equal(res.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await res.arrayBuffer()).byteLength, 53);

  assert.equal((await admin('DELETE', 'events/e1')).status, 409);
  assert.equal((await admin('DELETE', 'photos/a1')).status, 200);
  for (const size of ['full', 'thumb']) assert.equal((await admin('GET', `photos/a1/${size}`)).status, 404);
  assert.equal((await admin('DELETE', 'events/e1')).status, 200);
  const d = await data();
  assert.deepEqual([d.events.map((e) => e.id), d.photos.map((p) => p.id)], [['e2'], ['a2']]);
});

test('ảnh không hợp lệ bị từ chối và không lưu lại gì', async () => {
  await admin('PUT', 'events/e1', event());
  const bad = [
    [photo({ full: new Blob(['<svg onload=alert(1)>']) }), 400], [photo({ full: 'chữ' }), 400], [{ a: 1 }, 400],
    [photo({ full: jpeg(2_000_000) }), 413], [photo({ thumb: jpeg(200_000) }), 413], [photo({ event_id: 'khong-co' }), 404],
  ];
  for (const [body, status] of bad) assert.equal((await admin('PUT', 'photos/bad', body)).status, status);
  assert.equal((await admin('GET', 'photos/bad/full')).status, 404);
  assert.equal((await data()).photos.length, 0);
});

test('quyền alumni: xem, thêm sửa và xoá tách riêng', async (t) => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'photos/a1', photo());
  const as = async (sub, permissions) => {
    const Cookie = await loginAs(t, sub, { permissions });
    return async (method, path, body) => (await call(method, path, body, { Cookie })).status;
  };

  const viewer = await as('xem', ['alumni.view']);
  assert.equal(await viewer('GET', 'photos/a1/thumb'), 200);
  assert.equal(await viewer('PUT', 'events/e2', event()), 401);
  assert.equal(await viewer('PUT', 'photos/a2', photo()), 401);
  assert.equal(await viewer('DELETE', 'photos/a1'), 401);
  assert.equal(await viewer('DELETE', 'events/e1'), 401);

  const editor = await as('sua', ['alumni.view', 'alumni.edit']);
  assert.equal(await editor('PUT', 'events/e2', event()), 200);
  assert.equal(await editor('PUT', 'photos/a2', photo()), 200);
  assert.equal(await editor('DELETE', 'photos/a2'), 401);
  assert.equal(await editor('DELETE', 'events/e2'), 401);
  let d = await data();
  assert.deepEqual([d.events.length, d.photos.length], [2, 2]);

  const remover = await as('xoa', ['alumni.view', 'alumni.delete']);
  assert.equal(await remover('PUT', 'photos/a3', photo()), 401);
  for (const path of ['photos/a1', 'photos/a2', 'events/e1', 'events/e2']) assert.equal(await remover('DELETE', path), 200);
  d = await data();
  assert.deepEqual([d.events, d.photos], [[], []]);
});

test('mất quyền xem thì không mở lại được ảnh', async (t) => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'photos/a1', photo());
  const Cookie = await loginAs(t, 'u1', { roles: ['member'] });
  const open = async () => (await call('GET', 'photos/a1/full', undefined, { Cookie })).status;
  assert.equal(await open(), 200);
  await env.DB.prepare("DELETE FROM user_roles WHERE user_id = 'u1'").run();
  assert.equal(await open(), 401);
});

test('tải ảnh trùng id thì báo lỗi và giữ nguyên ảnh cũ', async () => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'photos/a1', photo());
  assert.equal((await admin('PUT', 'photos/a1', photo({ full: jpeg(80), thumb: jpeg(80) }))).status, 409);
  const sizes = await Promise.all(['full', 'thumb'].map(async (size) => (await (await admin('GET', `photos/a1/${size}`)).arrayBuffer()).byteLength));
  assert.deepEqual(sizes, [53, 13]);
  assert.equal((await data()).photos.length, 1);
});

test('sửa sự kiện vừa bị xoá thì báo lỗi, không tạo lại', async () => {
  await admin('PUT', 'events/e1', event());
  assert.equal((await admin('PUT', 'events/e1?edit', event({ title: 'Tên mới' }))).status, 200);
  await admin('DELETE', 'events/e1');
  assert.equal((await admin('PUT', 'events/e1?edit', event())).status, 404);
  assert.deepEqual((await data()).events, []);
});
