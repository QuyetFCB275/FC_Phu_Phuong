import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordKey } from '../public/js/lib/phone.js';
import { admin, call, cookie, data, env, fetchWith, googleLogin, key, player, register } from './helpers.js';

test('sai mật khẩu hoặc cookie giả thì không vào được', async () => {
  assert.equal((await call('POST', 'login', { password: 'sai' })).status, 401);
  const [expires, sig] = cookie.replace('session=', '').split('.');
  for (const fake of ['', `session=${Number(expires) + 1}.${sig}`, `session=1.${sig}`, 'session=9999999999.zz']) {
    assert.equal((await call('PUT', 'players/p9', player(), { Cookie: fake })).status, 401, fake);
  }
});

test('phiên hết hạn hoặc đổi mật khẩu thì phải đăng nhập lại', async (t) => {
  t.mock.method(Date, 'now', () => new Date('2100-01-01').getTime());
  assert.equal((await admin('PUT', 'players/p9', player())).status, 401);
  t.mock.restoreAll();
  const res = await fetchWith(
    new Request('https://fc.test/api/players/p1', { method: 'DELETE', headers: { Cookie: cookie } }),
    { ADMIN_PASSWORD: 'mat-khau-moi' },
  );
  assert.equal(res.status, 401);
});

test('đăng nhập bị chặn khi thử quá nhiều', async () => {
  const limited = { LOGIN_LIMITER: { limit: async () => ({ success: false }) } };
  const req = new Request('https://fc.test/api/login', { method: 'POST', body: '{"password":"test-password"}' });
  assert.equal((await fetchWith(req, limited)).status, 429);
});

test('đăng nhập Google: từ chối khi có dấu hiệu giả mạo', async (t) => {
  t.mock.method(console, 'error', () => {});
  const cases = [
    { state: 'gia-mao' }, { claims: { aud: 'ung-dung-khac' } }, { claims: { email_verified: false } }, { status: 400 },
  ];
  for (const options of cases) assert.equal(await googleLogin(t, 'u1', options), '/?login=failed', JSON.stringify(options));
  assert.equal((await data()).users.length, 0);
});

test('đăng xuất và hết hạn thì phiên Google không dùng được nữa', async (t) => {
  const first = await googleLogin(t, 'u1');
  const second = await googleLogin(t, 'u1');
  await call('POST', 'logout', {}, { Cookie: first });
  assert.equal((await data({ Cookie: first })).user, null);
  assert.equal((await data({ Cookie: second })).user.id, 'u1');
  const later = Date.now() + 31 * 24 * 3600 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal((await data({ Cookie: second })).user, null);
});

test('người mới đăng nhập chưa có vai trò nào và chỉ có quyền của Khách', async (t) => {
  const Cookie = await googleLogin(t, 'u1');
  const guest = await data({});
  const mine = await data({ Cookie });
  assert.equal(guest.user, null);
  assert.deepEqual([mine.user.id, mine.user.roles], ['u1', []]);
  assert.deepEqual(mine.permissions, ['players.view', 'lineup.view', 'matches.view', 'stats.view']);
  assert.deepEqual(mine.permissions, guest.permissions);
  assert.equal((await call('PUT', 'players/p9', player(), { Cookie })).status, 401);
  assert.equal((await call('PUT', 'me', { name: 'Nam', number: 10, position: 'FW', phone: '0911111111', bio: '' }, { Cookie })).status, 401);
});

test('nút đăng nhập Google chuyển tới đúng trang của Google', async () => {
  const url = new URL((await call('GET', 'auth/google')).headers.get('Location'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://fc.test/api/auth/callback');
});

const phoneLogin = (phone, secret) => call('POST', 'login/phone', { phone, key: secret });

test('đăng ký bằng số điện thoại: có phiên ngay nhưng phải chờ duyệt', async () => {
  const { Cookie, id } = await register('+84 912 345 678', { name: '  Đỗ Bình ' });
  const d = await data({ Cookie });
  assert.deepEqual(d.user, { id, name: 'Đỗ Bình', email: 'số …678', phone: '0912345678', player_id: null, roles: [] });
  assert.deepEqual(d.permissions, (await data({})).permissions);
  assert.equal((await call('PUT', 'me/password', { old_key: key('a'), key: key('b') }, { Cookie })).status, 401, 'chưa duyệt');
  const [account] = (await data()).users;
  assert.deepEqual([account.phone, account.roles], ['0912345678', '[]']);
});

test('nhiều cách viết số điện thoại là một tài khoản', async () => {
  await register('0912345678');
  for (const phone of ['0912345678', '84912345678', '+84912345678', '0912.345.678', ' 0912 345 678 ']) {
    assert.equal((await call('POST', 'register', { name: 'Khác', phone, key: key('b') })).status, 409, phone);
    assert.equal((await phoneLogin(phone, key('a'))).status, 200, phone);
  }
  assert.equal((await data()).users.length, 1);
});

test('đăng ký sai thông tin thì bị từ chối, không tạo tài khoản', async () => {
  const good = { name: 'Bình', phone: '0912345678', key: key('a') };
  const bad = [
    { name: ' ' }, { name: 'a'.repeat(61) }, { phone: '' }, { phone: null }, { phone: '091234567' }, { phone: '0112345678' }, { phone: '09123456789' },
    { key: undefined }, { key: 'matkhau123' }, { key: key('A') }, { key: [key('a')] },
  ];
  for (const o of bad) assert.equal((await call('POST', 'register', { ...good, ...o })).status, 400, JSON.stringify(o));
  assert.equal((await data()).users.length, 0);
});

test('đăng nhập bằng số điện thoại: sai số hay sai mật khẩu đều báo như nhau', async () => {
  await register('0912345678');
  const errors = [];
  for (const [phone, secret] of [['0912345678', key('b')], ['0912345679', key('a')]]) {
    const res = await phoneLogin(phone, secret);
    assert.deepEqual([res.status, res.headers.get('Set-Cookie')], [401, null]);
    errors.push((await res.json()).error);
  }
  assert.equal(errors[0], errors[1]);
  // Nhật ký ghi cả lần sai, không có số đầy đủ hay khoá.
  const { logins } = await data();
  assert.deepEqual(logins.map((l) => [l.method, l.ok, l.name, l.email]), [
    ['password', 0, '', 'số …679'], ['password', 0, 'Đỗ Bình', 'số …678'], ['password', 1, 'Đỗ Bình', 'số …678'],
  ]);
  assert.doesNotMatch(JSON.stringify(logins), /09123456|a{64}|b{64}/);
});

test('đăng ký, đăng nhập, đổi mật khẩu bị chặn khi thử quá nhiều', async () => {
  const { Cookie, id } = await register('0912345678');
  await env.DB.prepare("INSERT INTO user_roles VALUES (?, 'member')").bind(id).run();
  const keys = [];
  const limited = { LOGIN_LIMITER: { limit: async ({ key: k }) => { keys.push(k); return { success: false }; } } };
  const send = (method, path, body) => fetchWith(new Request(`https://fc.test/api/${path}`, {
    method, body: JSON.stringify(body), headers: { Cookie, 'CF-Connecting-IP': '203.0.113.7' },
  }), limited);
  assert.equal((await send('POST', 'register', { name: 'B', phone: '0912345679', key: key('a') })).status, 429);
  assert.equal((await send('POST', 'login/phone', { phone: '0912345678', key: key('a') })).status, 429);
  assert.equal((await send('PUT', 'me/password', { old_key: key('a'), key: key('b') })).status, 429);
  assert.deepEqual(keys, ['register:203.0.113.7', '203.0.113.7', '203.0.113.7']);
});

test('tự đổi mật khẩu: phải đúng mật khẩu cũ, các phiên khác bị đăng xuất', async (t) => {
  const { Cookie, id } = await register('0912345678');
  await env.DB.prepare("INSERT INTO user_roles VALUES (?, 'member')").bind(id).run();
  await env.DB.prepare('UPDATE users SET password_at = 0').run();
  const other = (await phoneLogin('0912345678', key('a'))).headers.get('Set-Cookie').split(';')[0];
  const change = async (body, headers = { Cookie }) => (await call('PUT', 'me/password', body, headers)).status;

  assert.equal(await change({ old_key: key('c'), key: key('b') }), 400);
  assert.equal(await change({ old_key: key('a'), key: 'ngan' }), 400);
  assert.equal((await phoneLogin('0912345678', key('a'))).status, 200, 'đổi hỏng thì mật khẩu cũ vẫn dùng được');
  assert.equal(await change({ old_key: key('a'), key: key('b') }), 200);
  assert.equal((await data({ Cookie })).user.id, id, 'giữ phiên đang dùng');
  assert.equal((await data({ Cookie: other })).user, null);
  assert.equal((await phoneLogin('0912345678', key('a'))).status, 401);
  assert.equal((await phoneLogin('0912345678', key('b'))).status, 200);

  const [entry] = (await data()).changes;
  assert.deepEqual([entry.what, entry.who, entry.email], ['mật khẩu', 'Đỗ Bình', 'số …678']);
  assert.deepEqual(JSON.parse(entry.before), { 'Tài khoản': 'Đỗ Bình, số …678', 'Mật khẩu': 'đặt lúc 07:00:00 01/01/1970' });

  const google = await googleLogin(t, 'u1');
  await env.DB.prepare("INSERT INTO user_roles VALUES ('u1', 'member')").run();
  assert.equal(await change({ old_key: key('a'), key: key('b') }, { Cookie: google }), 400, 'tài khoản Google');
  assert.equal(await change({ old_key: key('a'), key: key('b') }, { Cookie: cookie }), 400, 'mật khẩu quản lý');
});

test('khoá băm từ mật khẩu: tuỳ số điện thoại, cách gõ dấu không ảnh hưởng', async () => {
  const secret = await passwordKey('0912345678', 'mật khẩu 1'.normalize('NFC'));
  assert.match(secret, /^[0-9a-f]{64}$/);
  assert.equal(await passwordKey('0912345678', 'mật khẩu 1'.normalize('NFD')), secret);
  assert.notEqual(await passwordKey('0912345679', 'mật khẩu 1'), secret);
  await register('0912345678', { secret });
  assert.equal((await phoneLogin('0912345678', secret)).status, 200);
});
