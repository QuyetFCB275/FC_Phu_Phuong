import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupChanges } from '../public/js/lib/changes.js';
import { admin, call, data, due, env, event, loginAs, match, photo, player, stat } from './helpers.js';

const clear = () => env.DB.prepare('DELETE FROM changes').run();
const changes = async () => (await data()).changes.map((c) => ({ ...c, before: JSON.parse(c.before), after: JSON.parse(c.after) }));
const ok = async (...args) => assert.equal((await admin(...args)).status, 200, args.join(' '));

test('lịch sử: thêm, sửa, xoá ghi đúng người và giá trị trước, sau', async (t) => {
  const Cookie = await loginAs(t, 'u1', { roles: ['admin'] });
  await clear();
  const send = async (...args) => assert.equal((await call(...args, { Cookie })).status, 200);
  const cost = { date: '2026-12-01', kind: 'out', amount: 100000, description: 'Tiền sân' };
  await send('PUT', 'transactions/t1', cost);
  await send('PUT', 'transactions/t1', { ...cost, amount: 150000 });
  await ok('DELETE', 'transactions/t1');
  const [removed, edited, added] = await changes();
  const first = { 'Nội dung': 'Tiền sân', 'Loại': 'Chi', 'Ngày': '2026-12-01', 'Số tiền': 100000 };
  const second = { ...first, 'Số tiền': 150000 };
  assert.deepEqual([added.before, added.after], [null, first]);
  assert.deepEqual([edited.before, edited.after], [first, second]);
  assert.deepEqual([removed.before, removed.after], [second, null]);
  assert.deepEqual([added.who, added.email, added.what, added.item_id], ['Đỗ u1', 'u1@gmail.com', 'khoản chi/thu', 't1']);
  assert.deepEqual([removed.who, removed.email], ['Quản lý', '']);

  await ok('DELETE', 'users/u1');
  assert.ok((await changes()).some((c) => c.email === 'u1@gmail.com'), 'xoá tài khoản vẫn giữ lịch sử');
});

test('lịch sử: chụp đủ thông tin của từng loại mục', async () => {
  await ok('PUT', 'players/p2', player({ name: 'Hùng', number: null, position: '', phone: '', active: false }));
  let [c] = await changes();
  assert.deepEqual(c.before, { 'Tên': 'Nam', 'Số áo': 10, 'Vị trí': 'Tiền đạo', 'Điện thoại': '0900000000', 'Mô tả': '', 'Ảnh đại diện': '', 'Trạng thái': 'Đang đá' });
  assert.deepEqual(c.after, { 'Tên': 'Hùng', 'Số áo': null, 'Vị trí': 'Chưa rõ', 'Điện thoại': '', 'Mô tả': '', 'Ảnh đại diện': '', 'Trạng thái': 'Đã nghỉ' });

  await ok('PUT', 'matches/m1', match({ stats: [stat({ goals: 2, yellow: 1 }), stat({ player_id: 'p2', assists: 1 })] }));
  [c] = await changes();
  assert.deepEqual(c.after, {
    'Đối thủ': 'FC Láng', 'Ngày': '2026-12-20', 'Tỉ số': '3–1', 'Ghi chú': '', 'Ra sân': ['Hùng', 'Nam'],
    'Ghi bàn': ['Nam ×2'], 'Kiến tạo': ['Hùng'], 'Thẻ vàng': ['Nam'], 'Thẻ đỏ': [],
  });

  await ok('PUT', 'dues/d1', due());
  await ok('PUT', 'dues/d1/players/p1', { amount: 50000 });
  [c] = await changes();
  assert.deepEqual([c.what, c.before['Đã đóng'], c.after['Đã đóng'], c.after['Phải đóng']], ['đợt thu', [], ['Nam (50.000 đ)'], ['Hùng', 'Nam']]);
});

test('lịch sử: đội hình chỉ ghi khi đổi người', async () => {
  await clear();
  await ok('PUT', 'lineup', [{ player_id: 'p1', x: 50, y: 90 }]);
  await ok('PUT', 'lineup', [{ player_id: 'p1', x: 10, y: 20 }]);
  const all = await changes();
  assert.deepEqual(all.map((c) => [c.what, c.before, c.after]), [['đội hình', { 'Ra sân': [] }, { 'Ra sân': ['Nam'] }]]);
});

test('lịch sử: không tải ảnh lên, có ghi xoá ảnh', async () => {
  await ok('PUT', 'events/e1', event());
  await clear();
  await ok('PUT', 'photos/a1', photo());
  assert.equal((await changes()).length, 0);
  await ok('DELETE', 'photos/a1');
  await ok('DELETE', 'photos/a1');
  assert.deepEqual((await changes()).map((c) => [c.what, c.item_id, c.before['Số ảnh'], c.after['Số ảnh']]), [['sự kiện', 'e1', 1, 0]]);
});

test('lịch sử: lưu lỗi hoặc không đổi gì thì không ghi', async () => {
  await ok('PUT', 'matches/m1', match());
  await clear();
  assert.equal((await admin('PUT', 'matches/m1', match({ stats: [stat({ player_id: 'khong-co' })] }))).status, 409);
  assert.equal((await admin('DELETE', 'players/p1')).status, 409);
  assert.equal((await admin('PUT', 'dues/khong-co/players/p1', { amount: 50000 })).status, 404);
  await ok('PUT', 'matches/m1', match());
  await ok('DELETE', 'events/khong-co');
  assert.equal((await changes()).length, 0);
});

test('lịch sử: chỉ người có quyền xem mới xem được', async (t) => {
  const member = await loginAs(t, 'u1', { roles: ['member', 'treasurer', 'captain', 'photographer'] });
  const pending = await loginAs(t, 'u2');
  for (const headers of [{}, { Cookie: pending }, { Cookie: member }]) assert.deepEqual((await data(headers)).changes, []);
  const viewer = await loginAs(t, 'u3', { permissions: ['history.view'] });
  assert.equal((await data({ Cookie: viewer })).changes.length, 2);
});

test('lịch sử: người không được xem số điện thoại thì không nhận được số nào', async (t) => {
  await ok('PUT', 'players/p1', player({ phone: '0911111111' }));
  await ok('PUT', 'players/p1', player({ phone: '0911111111', name: 'Tú' }));
  await ok('DELETE', 'players/p2');
  const viewer = await loginAs(t, 'u1', { permissions: ['history.view'] });
  const hidden = (await data({ Cookie: viewer })).changes;
  assert.doesNotMatch(JSON.stringify(hidden), /Điện thoại|09\d{8}/);
  const [removed, renamed, phoneOnly, ...added] = hidden;
  assert.deepEqual(groupChanges([phoneOnly])[0].lines, ['Đã đổi số điện thoại']);
  assert.deepEqual(groupChanges([renamed])[0].lines, ['Tên: Nam → Tú']);
  assert.deepEqual(groupChanges([renamed, phoneOnly])[0].lines, ['Tên: Nam → Tú', 'Đã đổi số điện thoại']);
  assert.deepEqual(groupChanges([removed])[0].lines, ['Số áo: 10', 'Vị trí: Tiền đạo', 'Trạng thái: Đang đá']);
  assert.equal(added.length, 2);

  const full = await loginAs(t, 'u2', { permissions: ['history.view', 'players.phone'] });
  assert.deepEqual(groupChanges([(await data({ Cookie: full })).changes[2]])[0].lines, ['Điện thoại: 0900000000 → 0911111111']);
});

test('lịch sử: dòng quá một năm được dọn', async () => {
  await env.DB.prepare('UPDATE changes SET at = at - 366 * 86400').run();
  await ok('PUT', 'players/p1', player({ name: 'Mới' }));
  assert.deepEqual((await changes()).map((c) => c.after['Tên']), ['Mới']);
});

const row = (o) => ({ at: 1000, who: 'A', email: 'a@x', what: 'đợt thu', item_id: 'd1', ...o, before: JSON.stringify(o.before), after: JSON.stringify(o.after) });
const fund = (o) => ({ 'Đợt thu': 'Quỹ', 'Ngày': '2026-12-01', 'Số tiền': 100000, 'Đã đóng': [], ...o });

test('hiện lịch sử: chỉ ghi chỗ khác nhau, số và ngày dễ đọc', () => {
  const lines = (before, after) => groupChanges([row({ before, after })])[0];
  assert.deepEqual(
    lines(fund({ 'Đã đóng': ['Nam', 'Tú'] }), fund({ 'Ngày': '2026-12-02', 'Số tiền': 150000, 'Đã đóng': ['Nam', 'Nam'] })).lines,
    ['Ngày: 01/12/2026 → 02/12/2026', 'Số tiền: 100.000 → 150.000', 'Đã đóng: thêm Nam; bớt Tú'],
  );
  const added = lines(null, fund());
  assert.deepEqual([added.action, added.title, added.lines], ['Thêm', 'Quỹ', ['Ngày: 01/12/2026', 'Số tiền: 100.000']]);
  assert.equal(lines(fund(), null).action, 'Xoá');
  assert.deepEqual(lines({ 'Tên': 'Nam', 'Số áo': 10 }, { 'Tên': 'Nam', 'Số áo': null }).lines, ['Số áo: 10 → trống']);
  assert.equal(lines({ 'Ra sân': [] }, { 'Ra sân': ['Nam'] }).title, '');
});

test('hiện lịch sử: quyền của vai trò hiện bằng tiếng Việt', () => {
  const role = (permissions) => ({ 'Tên vai trò': 'Thủ quỹ', 'Quyền': permissions });
  const lines = (before, after) => groupChanges([row({ what: 'vai trò', before, after })])[0].lines;
  assert.deepEqual(lines(role(['fund.view', 'fund.delete']), role(['fund.view', 'players.phone'])), ['Quyền: thêm Cầu thủ (xem số điện thoại); bớt Quỹ (xoá)']);
  assert.deepEqual(lines(null, role(['fund.view', 'quyen.cu'])), ['Quyền: Quỹ (xem), quyen.cu']);
});

test('hiện lịch sử: dòng cũ có trường khác dòng mới vẫn đọc được', () => {
  const old = { 'Tài khoản': 'a@x', 'Quyền': 'Chờ duyệt', 'Cầu thủ': null, 'Phụ trách': [] };
  const account = { 'Tài khoản': 'a@x', 'Vai trò': ['Thành viên', 'Thủ quỹ'], 'Cầu thủ': 'Nam' };
  const expected = ['Quyền: Chờ duyệt → trống', 'Cầu thủ: trống → Nam', 'Vai trò: trống → Thành viên, Thủ quỹ'];
  assert.deepEqual(groupChanges([row({ before: old, after: account })])[0].lines, expected);
  assert.deepEqual(groupChanges([row({ before: old, after: { ...old, 'Quyền': 'Thành viên' } })])[0].lines, ['Quyền: Chờ duyệt → Thành viên']);
});

test('hiện lịch sử: gộp dòng liền nhau cùng người, cùng mục, trong 10 phút', () => {
  const [a, b, c] = [fund(), fund({ 'Đã đóng': ['Nam'] }), fund({ 'Đã đóng': ['Hùng', 'Nam'] })];
  const merged = groupChanges([row({ at: 1600, before: b, after: c }), row({ before: a, after: b })]);
  assert.deepEqual(merged.map((g) => [g.at, g.lines]), [[1600, ['Đã đóng: thêm Hùng, Nam']]]);
  for (const other of [{ at: 999 }, { email: 'b@x' }, { item_id: 'd2' }]) {
    assert.equal(groupChanges([row({ at: 1600, before: b, after: c }), row({ before: a, after: b, ...other })]).length, 2);
  }
  assert.deepEqual(groupChanges([row({ before: b, after: a }), row({ before: a, after: b })])[0].lines, ['Đã đổi lại như cũ']);
  const gone = groupChanges([row({ before: a, after: null }), row({ before: null, after: a })])[0];
  assert.deepEqual([gone.action, gone.title], ['Thêm rồi xoá', 'Quỹ']);
});

test('lịch sử tài khoản và số điện thoại tự sửa ghi đúng người làm', async (t) => {
  const Cookie = await loginAs(t, 'u1');
  const latest = async () => (await data()).changes[0];
  await ok('PUT', 'users/u1', { roles: ['member', 'treasurer'], player_id: 'p1' });
  let c = await latest();
  assert.deepEqual([c.what, JSON.parse(c.before), JSON.parse(c.after)], ['tài khoản',
    { 'Tài khoản': 'u1@gmail.com', 'Vai trò': [], 'Cầu thủ': null },
    { 'Tài khoản': 'u1@gmail.com', 'Vai trò': ['Thành viên', 'Thủ quỹ'], 'Cầu thủ': 'Nam' }]);
  await call('PUT', 'me', player({ phone: '0911' }), { Cookie });
  c = await latest();
  assert.deepEqual([c.email, c.what, c.item_id, JSON.parse(c.after)['Điện thoại']], ['u1@gmail.com', 'cầu thủ', 'p1', '0911']);
  assert.deepEqual((await data({ Cookie })).changes, []);
  await ok('DELETE', 'users/u1');
  c = await latest();
  assert.deepEqual([c.item_id, c.after], ['u1', null]);
});
