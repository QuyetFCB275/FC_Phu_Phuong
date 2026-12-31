// Trận đấu và số liệu từng cầu thủ. Trang Thống kê tự tính từ dữ liệu này.
import { crud } from '../lib/crud.js';
import { nameList } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { date, int, list, text } from '../lib/validate.js';

// Tên những người có số liệu ở một cột, ví dụ "Nam ×2".
const namesWith = (field) => nameList(`SELECT p.name || CASE WHEN s.${field} > 1 THEN ' ×' || s.${field} ELSE '' END AS name
  FROM match_stats s JOIN players p ON p.id = s.player_id WHERE s.match_id = ?1 AND s.${field} > 0`);
const SNAPSHOT = `SELECT json_object('Đối thủ', opponent, 'Ngày', date, 'Tỉ số', goals_for || '–' || goals_against, 'Ghi chú', note,
  'Ra sân', ${nameList('SELECT p.name FROM match_stats s JOIN players p ON p.id = s.player_id WHERE s.match_id = ?1')},
  'Ghi bàn', ${namesWith('goals')}, 'Kiến tạo', ${namesWith('assists')},
  'Thẻ vàng', ${namesWith('yellow')}, 'Thẻ đỏ', ${namesWith('red')}) FROM matches WHERE id = ?1`;

function saveMatch(db, id, b) {
  const goalsFor = int(b.goals_for, 'Bàn thắng', 0, 99);
  const stats = list(b.stats, 'Danh sách ra sân').map((s) => ({
    player_id: text(s.player_id, 'cầu thủ', 36),
    goals: int(s.goals, 'Bàn thắng', 0, 99),
    assists: int(s.assists, 'Kiến tạo', 0, 99),
    yellow: int(s.yellow, 'Thẻ vàng', 0, 2),
    red: int(s.red, 'Thẻ đỏ', 0, 1),
  }));
  const total = (field) => stats.reduce((sum, s) => sum + s[field], 0);
  if (total('goals') > goalsFor) throw new HttpError(400, 'Tổng bàn của cầu thủ nhiều hơn tỉ số');
  if (total('assists') > goalsFor) throw new HttpError(400, 'Tổng kiến tạo nhiều hơn số bàn thắng');
  return [
    db.prepare(
      `INSERT INTO matches (id, date, opponent, goals_for, goals_against, note) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (id) DO UPDATE SET date = ?2, opponent = ?3, goals_for = ?4, goals_against = ?5, note = ?6`,
    ).bind(
      id,
      date(b.date),
      text(b.opponent, 'tên đối thủ', 60),
      goalsFor,
      int(b.goals_against, 'Bàn thua', 0, 99),
      text(b.note, 'ghi chú', 300, false),
    ),
    db.prepare('DELETE FROM match_stats WHERE match_id = ?').bind(id),
    db.prepare(
      `INSERT INTO match_stats (match_id, player_id, goals, assists, yellow, red)
       SELECT ?1, value ->> 'player_id', value ->> 'goals', value ->> 'assists', value ->> 'yellow', value ->> 'red'
       FROM json_each(?2)`,
    ).bind(id, JSON.stringify(stats)),
  ];
}

export default {
  read: ({ db, can }) => ({
    // Trang Thống kê chỉ cần tỉ số.
    matches: (can('matches.view') || can('stats.view'))
      && db.prepare(`SELECT ${can('matches.view') ? '*' : 'id, goals_for, goals_against'} FROM matches ORDER BY date DESC, rowid DESC`),
    stats: (can('matches.view') || can('stats.view')) && db.prepare('SELECT * FROM match_stats'),
  }),
  routes: crud('matches', { module: 'matches', save: saveMatch, what: 'trận đấu', snapshot: SNAPSHOT }),
};
