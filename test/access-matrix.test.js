// Ai làm được gì: thử từng đối tượng với mọi API ghi và mọi dữ liệu đọc.
// Kết quả mong đợi viết tay trong bảng, không suy ra từ code, để code sai thì test báo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { PERMISSIONS } from '../public/js/lib/permissions.js';
import { admin, avatar, call, cookie, data, due, env, event, loginAs, match, photo, player } from './helpers.js';

const transaction = { date: '2026-12-01', kind: 'out', amount: 1000, description: 'Tiền sân' };
// Tên việc: [method, route, đường dẫn thử, dữ liệu]. Xoá thì nhắm vào mục không có, để mọi đối tượng dùng chung một bộ dữ liệu.
const ROUTES = {
  'lưu cầu thủ': ['PUT', 'players/:id', 'players/p9', player()],
  'xoá cầu thủ': ['DELETE', 'players/:id', 'players/khong-co'],
  'xếp đội hình': ['PUT', 'lineup', 'lineup', [{ player_id: 'p1', x: 50, y: 50 }]],
  'lưu trận': ['PUT', 'matches/:id', 'matches/m9', match()],
  'xoá trận': ['DELETE', 'matches/:id', 'matches/khong-co'],
  'lưu đợt thu': ['PUT', 'dues/:id', 'dues/d9', due()],
  'xoá đợt thu': ['DELETE', 'dues/:id', 'dues/khong-co'],
  'ghi đã đóng': ['PUT', 'dues/:id/players/:playerId', 'dues/d1/players/p1', { amount: 50000 }],
  'ghi tiền theo tháng': ['PUT', 'fund/:month/players/:playerId', 'fund/2026-12/players/p1', { amount: 50000 }],
  'lưu chi thu': ['PUT', 'transactions/:id', 'transactions/t9', transaction],
  'xoá chi thu': ['DELETE', 'transactions/:id', 'transactions/khong-co'],
  'lưu sự kiện': ['PUT', 'events/:id', 'events/e9', event()],
  'xoá sự kiện': ['DELETE', 'events/:id', 'events/khong-co'],
  'tải ảnh lên': ['PUT', 'photos/:id', 'photos/moi', photo],
  'xoá ảnh': ['DELETE', 'photos/:id', 'photos/khong-co'],
  'xem file ảnh': ['GET', 'photos/:id/:size', 'photos/a1/full'],
  'lưu tài khoản': ['PUT', 'users/:id', 'users/khong-co', { roles: [], player_id: null }],
  'xoá tài khoản': ['DELETE', 'users/:id', 'users/khong-co'],
  'đưa vào đội bóng': ['PUT', 'users/:id/player', 'users/khong-co/player', { player_id: 'p1' }],
  'đặt lại mật khẩu': ['PUT', 'users/:id/password', 'users/khong-co/password', { key: 'a'.repeat(64) }],
  'đổi mật khẩu của mình': ['PUT', 'me/password', 'me/password', {}],
  'lưu vai trò': ['PUT', 'roles/:id', 'roles/moi', { name: 'Vai trò mới', permissions: ['matches.view'] }],
  'xoá vai trò': ['DELETE', 'roles/:id', 'roles/khong-co'],
  'sửa hồ sơ của mình': ['PUT', 'me', 'me', player()],
  'đổi ảnh đại diện': ['PUT', 'players/:id/avatar', 'players/p2/avatar', avatar()],
  'bỏ ảnh đại diện': ['DELETE', 'players/:id/avatar', 'players/p2/avatar'],
  'xem ảnh đại diện': ['GET', 'players/:id/avatar/:avatar', 'players/p1/avatar/khong-co'],
};
const PUBLIC = ['POST login', 'POST login/phone', 'POST register', 'POST logout', 'GET auth/google', 'GET auth/callback'];

const OPEN = ['players', 'lineup', 'matches', 'stats']; // vai trò Khách cho mọi người xem
const FUND = ['dues', 'duePlayers', 'transactions'];
const ALBUM = ['events', 'photos'];
const READS = [...OPEN, 'phone', ...FUND, ...ALBUM, 'users', 'roles', 'logins', 'changes'];

const ME = 'sửa hồ sơ của mình'; // ai đã duyệt cũng gọi được
const MY_PASSWORD = 'đổi mật khẩu của mình'; // ai được ME thì cũng được
const AVATAR_WRITES = ['đổi ảnh đại diện', 'bỏ ảnh đại diện']; // ảnh của người khác
const EVERYONE = ['xem ảnh đại diện']; // Khách có players.view nên ai cũng xem được
const FUND_WRITES = ['lưu đợt thu', 'xoá đợt thu', 'ghi đã đóng', 'ghi tiền theo tháng', 'lưu chi thu', 'xoá chi thu'];
const TEAM_WRITES = ['xếp đội hình', 'lưu trận', 'xoá trận'];
const ALBUM_WRITES = ['lưu sự kiện', 'xoá sự kiện', 'tải ảnh lên', 'xoá ảnh'];

// Đối tượng: [việc làm được, dữ liệu xem được].
const ROLES = {
  member: [[ME, 'xem file ảnh'], [...OPEN, ...FUND, ...ALBUM]],
  treasurer: [[ME, ...FUND_WRITES], [...OPEN, ...FUND]],
  captain: [[ME, ...TEAM_WRITES], OPEN],
  photographer: [[ME, 'xem file ảnh', ...ALBUM_WRITES], [...OPEN, ...ALBUM]],
  admin: [Object.keys(ROUTES), READS],
};
// Vai trò tạm chỉ có đúng một quyền, cộng với quyền của Khách.
const SINGLE = {
  'players.view': [[ME], OPEN],
  'players.edit': [[ME, 'lưu cầu thủ', ...AVATAR_WRITES], OPEN],
  'players.delete': [[ME, 'xoá cầu thủ'], OPEN],
  'players.phone': [[ME], [...OPEN, 'phone']],
  'lineup.view': [[ME], OPEN],
  'lineup.edit': [[ME, 'xếp đội hình'], OPEN],
  'matches.view': [[ME], OPEN],
  'matches.edit': [[ME, 'lưu trận'], OPEN],
  'matches.delete': [[ME, 'xoá trận'], OPEN],
  'stats.view': [[ME], OPEN],
  'fund.view': [[ME], [...OPEN, ...FUND]],
  'fund.edit': [[ME, 'lưu đợt thu', 'ghi đã đóng', 'ghi tiền theo tháng', 'lưu chi thu'], OPEN],
  'fund.delete': [[ME, 'xoá đợt thu', 'xoá chi thu'], OPEN],
  'alumni.view': [[ME, 'xem file ảnh'], [...OPEN, ...ALBUM]],
  'alumni.edit': [[ME, 'lưu sự kiện', 'tải ảnh lên'], OPEN],
  'alumni.delete': [[ME, 'xoá sự kiện', 'xoá ảnh'], OPEN],
  'members.view': [[ME], [...OPEN, 'users', 'roles']],
  'members.edit': [[ME, 'lưu tài khoản', 'đưa vào đội bóng', 'đặt lại mật khẩu'], OPEN],
  'members.delete': [[ME, 'xoá tài khoản'], OPEN],
  'roles.view': [[ME], [...OPEN, 'roles']],
  'roles.edit': [[ME, 'lưu vai trò'], OPEN],
  'roles.delete': [[ME, 'xoá vai trò'], OPEN],
  'logins.view': [[ME], [...OPEN, 'logins']],
  'history.view': [[ME], [...OPEN, 'changes']],
};

const visible = (d) => READS.filter((key) => (key === 'phone' ? d.players.some((p) => 'phone' in p) : d[key].length > 0));

async function seed() {
  for (const [path, body] of [
    ['lineup', [{ player_id: 'p1', x: 50, y: 50 }]], ['matches/m1', match()], ['dues/d1', due()],
    ['transactions/t1', transaction], ['events/e1', event()], ['photos/a1', photo()],
  ]) assert.equal((await admin('PUT', path, body)).status, 200, path);
}

test('mọi API và mọi quyền đều có trong bảng', async () => {
  const dir = new URL('../src/features/', import.meta.url);
  const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => f.replaceAll('\\', '/'));
  const features = await Promise.all(files.map((f) => import(new URL(f, dir))));
  const routes = features.flatMap((f) => f.default.routes).map(([method, path]) => `${method} ${path}`);
  assert.deepEqual(routes.sort(), [...PUBLIC, ...Object.values(ROUTES).map(([method, path]) => `${method} ${path}`)].sort());
  assert.deepEqual(Object.keys(SINGLE).sort(), [...PERMISSIONS].sort());
});

test('từng đối tượng chỉ xem và làm được đúng phần của mình', async (t) => {
  await seed();
  const subjects = [
    ['khách', '', [], OPEN],
    ['chờ duyệt', await loginAs(t, 'cho'), [], OPEN],
    ['mật khẩu quản lý', cookie, ...ROLES.admin],
  ];
  for (const [id, expected] of Object.entries(ROLES)) subjects.push([`vai trò ${id}`, await loginAs(t, id, { roles: [id] }), ...expected]);
  for (const [permission, expected] of Object.entries(SINGLE)) {
    subjects.push([`quyền ${permission}`, await loginAs(t, permission, { permissions: [permission] }), ...expected]);
  }
  // Mỗi lần gọi prepare mất vài mili giây, mà bảng này có hơn 600 lượt gọi API, nên dùng lại câu lệnh đã chuẩn bị.
  const { DB } = env;
  const prepared = new Map();
  t.after(() => { env.DB = DB; });
  env.DB = {
    batch: (statements) => DB.batch(statements),
    prepare: (sql) => prepared.get(sql) ?? prepared.set(sql, DB.prepare(sql)).get(sql),
  };
  // Đọc hết trước rồi mới ghi, để dữ liệu ghi thử không ảnh hưởng tới phần đọc.
  for (const [who, Cookie, , reads] of subjects) assert.deepEqual(visible(await data({ Cookie })), reads, `${who} xem được`);
  for (const [i, [who, Cookie, writes]] of subjects.entries()) {
    for (const [name, [method, , path, body]] of Object.entries(ROUTES)) {
      const send = body === photo ? [`${path}-${i}`, photo()] : [path, body];
      const { status } = await call(method, ...send, { Cookie });
      if ([...EVERYONE, ...writes, writes.includes(ME) && MY_PASSWORD].includes(name)) assert.ok(status < 500 && ![401, 403].includes(status), `${who} phải được ${name}, nhưng nhận ${status}`);
      else assert.equal(status, 401, `${who} không được ${name}`);
    }
  }
});

test('nhiều vai trò thì quyền cộng dồn, bỏ hết vai trò thì về như khách', async (t) => {
  await seed();
  const Cookie = await loginAs(t, 'u1', { roles: ['treasurer', 'photographer'] });
  assert.deepEqual(visible(await data({ Cookie })), [...OPEN, ...FUND, ...ALBUM]);
  for (const path of ['dues', 'events']) assert.equal((await call('DELETE', `${path}/khong-co`, undefined, { Cookie })).status, 200, path);
  assert.equal((await call('PUT', 'matches/m9', match(), { Cookie })).status, 401);

  await env.DB.prepare('DELETE FROM user_roles').run();
  assert.deepEqual(visible(await data({ Cookie })), OPEN);
  assert.equal((await call('DELETE', 'dues/khong-co', undefined, { Cookie })).status, 401);
});

test('tắt quyền của Khách thì khách và người chờ duyệt không còn thấy gì', async (t) => {
  await seed();
  const Cookie = await loginAs(t, 'u1');
  await env.DB.prepare("UPDATE roles SET permissions = '[]' WHERE id = 'guest'").run();
  for (const headers of [{}, { Cookie }]) {
    assert.deepEqual(visible(await data(headers)), []);
    assert.equal((await call('GET', 'players/p1/avatar/khong-co', undefined, headers)).status, 401);
  }
});
