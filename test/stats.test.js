import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ranking, resultOf, teamRecord } from '../public/js/lib/stats.js';
import { admin, data, env, loginAs, match, stat } from './helpers.js';

const score = (goals_for, goals_against) => ({ goals_for, goals_against });
const people = (...ids) => ids.map((id) => ({ id, name: id }));
const order = (rows) => rows.map((r) => r.p.id);

test('thắng, hoà, thua và tổng bàn của đội', () => {
  assert.deepEqual([score(2, 1), score(1, 1), score(0, 3)].map(resultOf), [1, 0, -1]);
  assert.deepEqual(teamRecord([score(2, 1), score(5, 0), score(1, 1), score(0, 3)]), {
    played: 4, won: 2, drawn: 1, lost: 1, scored: 8, conceded: 5,
  });
  assert.deepEqual(teamRecord([]), { played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0 });
});

test('bảng xếp hạng chỉ gồm người đã ra sân, kể cả người đã nghỉ', () => {
  const players = [{ id: 'da-nghi', active: 0 }, { id: 'chua-da', active: 1 }];
  const rows = ranking(players, [stat({ player_id: 'da-nghi' })], 'goals');
  assert.deepEqual(rows, [{ p: players[0], played: 1, goals: 0, assists: 0, yellow: 0, red: 0 }]);
});

test('cộng dồn số liệu qua các trận và xếp theo cột đang chọn', () => {
  const stats = [
    stat({ player_id: 'a', goals: 1, yellow: 1 }), stat({ player_id: 'a', goals: 2, yellow: 1, red: 1 }),
    stat({ player_id: 'b', goals: 1, assists: 4 }),
  ];
  const [a, b] = ranking(people('b', 'a'), stats, 'goals');
  assert.deepEqual(a, { p: { id: 'a', name: 'a' }, played: 2, goals: 3, assists: 0, yellow: 2, red: 1 });
  assert.equal(b.p.id, 'b');
  assert.deepEqual(order(ranking(people('a', 'b'), stats, 'assists')), ['b', 'a']);
  for (const column of ['played', 'yellow', 'red']) assert.deepEqual(order(ranking(people('b', 'a'), stats, column)), ['a', 'b'], column);
});

test('bằng nhau thì xét nhiều bàn, nhiều kiến tạo, rồi đá ít trận hơn', () => {
  const stats = [
    stat({ player_id: 'nhieu-tran', goals: 1, assists: 1, yellow: 1 }), stat({ player_id: 'nhieu-tran' }),
    stat({ player_id: 'it-tran', goals: 1, assists: 1, yellow: 1 }),
    stat({ player_id: 'kien-tao', goals: 1, assists: 2, yellow: 1 }),
    stat({ player_id: 'nhieu-ban', goals: 2, yellow: 1 }),
  ];
  const players = people('nhieu-tran', 'it-tran', 'kien-tao', 'nhieu-ban');
  assert.deepEqual(order(ranking(players, stats, 'yellow')), ['nhieu-ban', 'kien-tao', 'it-tran', 'nhieu-tran']);
});

test('chỉ có quyền Thống kê thì không thấy đối thủ, ghi chú mà vẫn tính đúng', async (t) => {
  await admin('PUT', 'matches/m1', match({ note: 'Ghi chú riêng' }));
  // Vai trò Khách áp dụng cho mọi người, nên phải bỏ quyền của nó trước.
  await env.DB.prepare("UPDATE roles SET permissions = '[]' WHERE id = 'guest'").run();
  const d = await data({ Cookie: await loginAs(t, 'thong-ke', { permissions: ['stats.view'] }) });
  assert.deepEqual(d.permissions, ['stats.view']);
  assert.deepEqual(d.matches, [{ id: 'm1', goals_for: 3, goals_against: 1 }]);
  assert.doesNotMatch(JSON.stringify(d), /FC Láng|Ghi chú riêng|2026-12-20/);

  const full = await data();
  assert.deepEqual(teamRecord(d.matches), teamRecord(full.matches));
  const numbers = (x) => ranking(x.players, x.stats, 'goals').map(({ p, ...row }) => [p.name, row]);
  assert.equal(numbers(d).length, 2);
  assert.deepEqual(numbers(d), numbers(full));

  // Không có quyền Kết quả lẫn Thống kê thì không nhận được gì.
  await env.DB.prepare(`UPDATE roles SET permissions = '["players.view"]' WHERE id = 'guest'`).run();
  const guest = await data({});
  assert.deepEqual([guest.matches, guest.stats], [[], []]);
});
