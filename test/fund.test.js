import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debtsOf, filterPayments, monthName, monthsOf, rosterOf, summary } from '../public/js/lib/fund.js';
import { admin, call, data, due, loginAs, player } from './helpers.js';

test('sửa đợt thu không làm mất người đã đóng', async () => {
  await admin('PUT', 'dues/d1', due());
  assert.equal((await admin('PUT', 'dues/d1/players/p1', { paid: true })).status, 200);
  assert.equal((await admin('PUT', 'dues/d1/players/khong-co', { paid: true })).status, 404);
  assert.equal((await admin('PUT', 'dues/d1', due({ amount: 150000, player_ids: ['p2'] }))).status, 200);
  const d = await data();
  assert.equal(d.dues[0].amount, 150000);
  assert.deepEqual(d.duePlayers.map((x) => [x.player_id, x.paid]).sort(), [['p1', 1], ['p2', 0]]);
});

test('khoản quỹ sai bị từ chối', async () => {
  const bad = [
    ['dues/d1', due({ amount: 0 })], ['dues/d1', due({ player_ids: [] })],
    ['transactions/t1', { date: '2026-12-01', kind: 'x', amount: 1, description: 'a' }],
  ];
  for (const [path, body] of bad) assert.equal((await admin('PUT', path, body)).status, 400, JSON.stringify(body));
});

const transaction = (o) => ({ date: '2026-12-01', kind: 'out', amount: 50000, description: 'Tiền sân', ...o });

test('quyền xem quỹ: khách mặc định không thấy, có fund.view thì thấy nhưng không ghi được', async (t) => {
  await admin('PUT', 'dues/d1', due());
  await admin('PUT', 'transactions/t1', transaction());
  const seen = (d) => [d.dues.length, d.duePlayers.length, d.transactions.length];
  assert.deepEqual(seen(await data({})), [0, 0, 0]);

  const Cookie = await loginAs(t, 'u1', { permissions: ['fund.view'] });
  assert.deepEqual(seen(await data({ Cookie })), [1, 2, 1]);
  const writes = [
    ['PUT', 'dues/d1', due({ amount: 1 })], ['DELETE', 'dues/d1'], ['PUT', 'dues/d1/players/p1', { paid: true }],
    ['PUT', 'transactions/t1', transaction({ amount: 1 })], ['DELETE', 'transactions/t1'],
  ];
  for (const [method, path, body] of writes) {
    assert.equal((await call(method, path, body, { Cookie })).status, 401, `${method} ${path}`);
  }
  const d = await data();
  assert.deepEqual([d.dues[0].amount, d.transactions[0].amount, d.duePlayers.some((x) => x.paid)], [100000, 50000, false]);
});

test('fund.edit thêm, sửa, đánh dấu đã đóng được nhưng không xoá được', async (t) => {
  const Cookie = await loginAs(t, 'u1', { permissions: ['fund.view', 'fund.edit'] });
  const as = async (method, path, body) => (await call(method, path, body, { Cookie })).status;
  assert.equal(await as('PUT', 'dues/d1', due()), 200);
  assert.equal(await as('PUT', 'transactions/t1', transaction()), 200);
  assert.equal(await as('PUT', 'dues/d1/players/p1', { paid: true }), 200);
  assert.equal(await as('DELETE', 'dues/d1'), 401);
  assert.equal(await as('DELETE', 'transactions/t1'), 401);
  const d = await data();
  assert.deepEqual([d.dues.length, d.transactions.length, d.duePlayers.find((x) => x.player_id === 'p1').paid], [1, 1, 1]);
});

test('sửa mục quỹ vừa bị xoá thì báo lỗi, không tạo lại', async () => {
  await admin('PUT', 'dues/d1', due());
  await admin('PUT', 'transactions/t1', transaction());
  assert.equal((await admin('PUT', 'dues/d1?edit', due({ amount: 150000 }))).status, 200);
  assert.equal((await admin('DELETE', 'dues/d1')).status, 200);
  assert.equal((await admin('DELETE', 'transactions/t1')).status, 200);
  assert.equal((await admin('PUT', 'dues/d1?edit', due())).status, 404);
  assert.equal((await admin('PUT', 'transactions/t1?edit', transaction())).status, 404);
  const d = await data();
  assert.deepEqual([d.dues, d.duePlayers, d.transactions], [[], [], []]);
});

// Quỹ mẫu ba tháng cuối năm. Bình nợ nhiều nhất, Cường đã nghỉ mà còn nợ tháng 10.
const FUND = {
  dues: [
    { id: 'd12b', date: '2026-12-20', title: 'Áo đấu', amount: 50 },
    { id: 'd12a', date: '2026-12-01', title: 'Quỹ tháng 12', amount: 300 },
    { id: 'd11', date: '2026-11-05', title: 'Quỹ tháng 11', amount: 200 },
    { id: 'd10', date: '2026-10-05', title: 'Quỹ tháng 10', amount: 100 },
  ],
  duePlayers: [['d10', 'an', 1], ['d10', 'binh', 0], ['d10', 'cuong', 0], ['d11', 'an', 1], ['d11', 'binh', 1],
    ['d12a', 'an', 1], ['d12a', 'binh', 0], ['d12b', 'an', 0], ['d12b', 'binh', 0],
  ].map(([due_id, player_id, paid]) => ({ due_id, player_id, paid })),
  transactions: [
    { id: 't4', date: '2026-12-31', kind: 'out', amount: 10 }, { id: 't3', date: '2026-11-20', kind: 'out', amount: 40 },
    { id: 't2', date: '2026-11-15', kind: 'in', amount: 500 }, { id: 't1', date: '2026-10-10', kind: 'out', amount: 30 },
  ],
};
const PLAYERS = [{ id: 'an', active: 1 }, { id: 'binh', active: 1 }, { id: 'cuong', active: 0 }, { id: 'moi', active: 1 }];
const EMPTY = { dues: [], duePlayers: [], transactions: [] };

const YEAR_2027 = [
  '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06',
  '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12',
];
test('danh sách tháng: đủ 12 tháng trong năm, thêm tháng ngoài năm có phát sinh, xếp từ cũ đến mới', () => {
  assert.deepEqual(monthsOf(EMPTY, '2027-01'), YEAR_2027);
  assert.deepEqual(monthsOf(EMPTY, '2027-09'), YEAR_2027);
  assert.deepEqual(monthsOf(FUND, '2027-02'), ['2026-10', '2026-11', '2026-12', ...YEAR_2027]);
  const items = {
    dues: [{ date: '2027-02-01' }, { date: '2028-01-31' }],
    transactions: [{ date: '2027-02-28' }, { date: '2026-12-31' }],
  };
  assert.deepEqual(monthsOf(items, '2027-01'), ['2026-12', ...YEAR_2027, '2028-01'], 'tháng chỉ có khoản chi vẫn hiện');
});

test('tên tháng', () => {
  assert.deepEqual(['2026-12', '2027-01'].map(monthName), ['tháng 12/2026', 'tháng 1/2027']);
});

test('tổng theo tháng: thu và chi của riêng tháng đó, còn lại cộng dồn tới hết tháng', () => {
  assert.deepEqual(summary(FUND, '2026-10'), { income: 100, spent: 30, balance: 70 }, 'không tính các tháng sau');
  assert.deepEqual(summary(FUND, '2026-11'), { income: 900, spent: 40, balance: 930 }, 'thu khác tính vào đã thu');
  assert.deepEqual(summary(FUND, '2026-12'), { income: 300, spent: 10, balance: 1220 });
  assert.deepEqual(summary(FUND, '2027-01'), { income: 0, spent: 0, balance: 1220 }, 'tháng chưa có gì vẫn giữ số dư cũ');
  assert.deepEqual(summary(FUND, '2026-09'), { income: 0, spent: 0, balance: 0 });
  assert.deepEqual(summary(FUND), { income: 1300, spent: 80, balance: 1220 }, 'mọi tháng');
});

test('tổng: quỹ có thể âm, chưa có dữ liệu thì bằng 0', () => {
  const fund = { ...FUND, duePlayers: FUND.duePlayers.map((x) => ({ ...x, paid: 0 })), transactions: [{ date: '2026-10-10', kind: 'out', amount: 30 }] };
  assert.deepEqual(summary(fund, '2026-10'), { income: 0, spent: 30, balance: -30 });
  for (const month of ['', '2026-12']) assert.deepEqual(summary(EMPTY, month), { income: 0, spent: 0, balance: 0 });
});

test('lọc khoản đóng theo tháng, theo người, theo đã đóng hay chưa', () => {
  const found = (filter) => filterPayments(FUND, filter).map((x) => `${x.due.id} ${x.player_id}`);
  assert.equal(found({}).length, 9);
  assert.deepEqual(found({ month: '2026-12' }), ['d12a an', 'd12a binh', 'd12b an', 'd12b binh']);
  assert.deepEqual(found({ player: 'binh' }), ['d10 binh', 'd11 binh', 'd12a binh', 'd12b binh']);
  assert.deepEqual(found({ paid: '1' }), ['d10 an', 'd11 an', 'd11 binh', 'd12a an']);
  assert.deepEqual(found({ paid: '0' }), ['d10 binh', 'd10 cuong', 'd12a binh', 'd12b an', 'd12b binh']);
  assert.deepEqual(found({ month: '2026-12', player: 'an', paid: '0' }), ['d12b an']);
  assert.deepEqual(found({ month: '2026-12', player: 'an', paid: '1' }), ['d12a an']);
  assert.deepEqual(found({ month: '2026-11', paid: '0' }), []);
  assert.deepEqual(found({ month: '2026-09' }), []);
});

test('ai còn nợ: cộng dồn các đợt, nợ nhiều trước, tính cả người đã nghỉ', () => {
  const debts = (filter) => debtsOf(PLAYERS, filterPayments(FUND, filter)).map((d) => [d.p.id, d.count, d.total]);
  assert.deepEqual(debts({}), [['binh', 3, 450], ['cuong', 1, 100], ['an', 1, 50]]);
  assert.deepEqual(debts({ month: '2026-12' }), [['binh', 2, 350], ['an', 1, 50]]);
  assert.deepEqual(debts({ month: '2026-11' }), [], 'ai cũng đã đóng đủ');
});

test('dữ liệu từ server dùng thẳng được cho phần tính theo tháng', async () => {
  for (const [path, body] of [
    ['dues/d11', due({ date: '2026-11-01', amount: 200000 })], ['dues/d12', due({ date: '2026-12-01', amount: 100000 })],
    ['dues/d11/players/p1', { paid: true }], ['dues/d11/players/p2', { paid: true }], ['dues/d12/players/p1', { paid: true }],
    ['transactions/t1', transaction({ date: '2026-11-20', amount: 150000 })],
  ]) assert.equal((await admin('PUT', path, body)).status, 200, path);
  const d = await data();
  assert.deepEqual(monthsOf(d, '2027-01'), ['2026-11', '2026-12', ...YEAR_2027]);
  assert.deepEqual(summary(d, '2026-11'), { income: 400000, spent: 150000, balance: 250000 });
  assert.deepEqual(summary(d, '2026-12'), { income: 100000, spent: 0, balance: 350000 });
  assert.deepEqual(summary(d), { income: 500000, spent: 150000, balance: 350000 });
  const found = (filter) => filterPayments(d, filter).map((x) => [x.due.id, x.player_id]);
  assert.deepEqual(found({ paid: '0' }), [['d12', 'p2']]);
  assert.deepEqual(found({ month: '2026-12', paid: '1' }), [['d12', 'p1']]);
  assert.deepEqual(debtsOf(d.players, filterPayments(d, {})).map((x) => [x.p.id, x.total]), [['p2', 100000]]);
});

test('đánh dấu đã đóng cho người chưa có trong đợt thì thêm họ vào đợt', async () => {
  await admin('PUT', 'players/p3', player({ name: 'Hùng' }));
  await admin('PUT', 'dues/d1', due());
  await admin('PUT', 'dues/d1/players/p1', { paid: true });
  const pay = async (path, paid) => (await admin('PUT', path, { paid })).status;
  const members = async () => (await data()).duePlayers.map((x) => [x.due_id, x.player_id, x.paid]).sort();

  // Bỏ đánh dấu cho người ngoài đợt thì không được ghi nợ cho họ.
  assert.equal(await pay('dues/d1/players/p3', false), 404);
  assert.deepEqual(await members(), [['d1', 'p1', 1], ['d1', 'p2', 0]]);

  assert.equal(await pay('dues/d1/players/p3', true), 200);
  assert.deepEqual(await members(), [['d1', 'p1', 1], ['d1', 'p2', 0], ['d1', 'p3', 1]]);
  const [change] = (await data()).changes.filter((c) => JSON.parse(c.after)?.['Đã đóng']?.includes('Hùng'));
  assert.deepEqual([change.what, JSON.parse(change.before)['Phải đóng'], JSON.parse(change.after)['Phải đóng']],
    ['đợt thu', ['Nam', 'Nam'], ['Hùng', 'Nam', 'Nam']]);

  assert.equal(await pay('dues/d1/players/p3', false), 200);
  assert.deepEqual(await members(), [['d1', 'p1', 1], ['d1', 'p2', 0], ['d1', 'p3', 0]]);

  assert.equal(await pay('dues/khong-co/players/p3', true), 404);
  assert.equal(await pay('dues/d1/players/khong-co', true), 404);
  assert.equal((await members()).length, 3);
});

test('danh sách đóng quỹ gồm cả đội, người ngoài đợt để trống tình trạng', () => {
  const players = [
    { id: 'da-dong', active: 1 }, { id: 'chua-dong', active: 1 }, { id: 'ngoai-dot', active: 1 },
    { id: 'nghi-con-no', active: 0 }, { id: 'nghi-ngoai-dot', active: 0 },
  ];
  const duePlayers = [
    { due_id: 'd1', player_id: 'da-dong', paid: 1 }, { due_id: 'd1', player_id: 'chua-dong', paid: 0 },
    { due_id: 'd1', player_id: 'nghi-con-no', paid: 0 },
    { due_id: 'd2', player_id: 'ngoai-dot', paid: 1 }, { due_id: 'd2', player_id: 'nghi-ngoai-dot', paid: 1 },
  ];
  const roster = (due, filter) => rosterOf({ players, duePlayers }, due, filter).map((x) => [x.p.id, x.paid]);
  const d1 = { id: 'd1' };
  assert.deepEqual(roster(d1), [['da-dong', 1], ['chua-dong', 0], ['ngoai-dot', null], ['nghi-con-no', 0]]);
  assert.deepEqual(roster(undefined), [['da-dong', 0], ['chua-dong', 0], ['ngoai-dot', 0]]);
  assert.deepEqual(roster(d1, { player: 'ngoai-dot' }), [['ngoai-dot', null]]);
  assert.deepEqual(roster(d1, { player: 'nghi-ngoai-dot' }), []);
  assert.deepEqual(roster(d1, { paid: '1' }), [['da-dong', 1]]);
  assert.deepEqual(roster(d1, { paid: '0' }), [['chua-dong', 0], ['nghi-con-no', 0]]);
  assert.deepEqual(roster(d1, { player: 'da-dong', paid: '0' }), []);
});
