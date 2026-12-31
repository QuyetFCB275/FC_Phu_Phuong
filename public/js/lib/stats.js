// Tính thống kê từ các trận đã nhập. Không đụng tới giao diện để test được bằng node.
import { sum } from './format.js';

// 1 là thắng, 0 là hoà, -1 là thua.
export const resultOf = (m) => Math.sign(m.goals_for - m.goals_against);

export function teamRecord(matches) {
  const count = (result) => matches.filter((m) => resultOf(m) === result).length;
  return {
    played: matches.length, won: count(1), drawn: count(0), lost: count(-1),
    scored: sum(matches, (m) => m.goals_for), conceded: sum(matches, (m) => m.goals_against),
  };
}

// Chỉ gồm người đã ra sân, xếp theo cột sortBy từ cao xuống thấp.
// Bằng nhau thì xét nhiều bàn hơn, nhiều kiến tạo hơn, đá ít trận hơn.
export function ranking(players, stats, sortBy) {
  return players.map((p) => {
    const mine = stats.filter((s) => s.player_id === p.id);
    const row = { p, played: mine.length };
    for (const f of ['goals', 'assists', 'yellow', 'red']) row[f] = sum(mine, (s) => s[f]);
    return row;
  }).filter((r) => r.played).sort((a, b) => b[sortBy] - a[sortBy] || b.goals - a.goals || b.assists - a.assists || a.played - b.played);
}
