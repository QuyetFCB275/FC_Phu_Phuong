import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admin, call, data, event, googleLogin, jpeg, photo } from './helpers.js';

test('album ảnh: tải lên, thành viên xem được, xoá', async (t) => {
  await admin('PUT', 'events/e1', event());
  await admin('PUT', 'events/e2', event({ title: 'Sinh nhật đội' }));
  assert.equal((await admin('PUT', 'photos/a1', photo())).status, 200);
  assert.equal((await admin('PUT', 'photos/a2', photo({ event_id: 'e2' }))).status, 200);
  const Cookie = await googleLogin(t, 'u1');
  for (const headers of [{}, { Cookie }]) {
    assert.deepEqual((await data(headers)).photos, []);
    assert.equal((await call('GET', 'photos/a1/full', undefined, headers)).status, 401);
  }
  await admin('PUT', 'users/u1', { role: 'member' });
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
