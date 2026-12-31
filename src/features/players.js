// Cầu thủ và đội hình ra sân.
import { crud } from '../lib/crud.js';
import { nameList, record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { int, list, text } from '../lib/validate.js';

const POSITIONS = ['', 'GK', 'DF', 'MF', 'FW'];

export const PLAYER_SNAPSHOT = `SELECT json_object('Tên', name, 'Số áo', number,
  'Vị trí', CASE position WHEN 'GK' THEN 'Thủ môn' WHEN 'DF' THEN 'Hậu vệ' WHEN 'MF' THEN 'Tiền vệ' WHEN 'FW' THEN 'Tiền đạo' ELSE 'Chưa rõ' END,
  'Điện thoại', phone, 'Trạng thái', CASE active WHEN 1 THEN 'Đang đá' ELSE 'Đã nghỉ' END) FROM players WHERE id = ?1`;
// Chỉ có tên, nên đổi chỗ đứng trên sân thì không tính là thay đổi.
const LINEUP_SNAPSHOT = `SELECT json_object('Ra sân', ${nameList('SELECT p.name FROM lineup l JOIN players p ON p.id = l.player_id')})`;

function position(value) {
  if (!POSITIONS.includes(value)) throw new HttpError(400, 'Vị trí không hợp lệ');
  return value;
}

function savePlayer(db, id, b, { can }) {
  const active = b.active ? 1 : 0;
  // null là giữ số đang có: người gửi không đổi số, hoặc không có quyền xem số.
  const phone = b.phone === undefined || !can('players.phone') ? null : text(b.phone, 'số điện thoại', 20, false);
  const statements = [
    db.prepare(
      `INSERT INTO players (id, name, number, position, phone, active) VALUES (?1, ?2, ?3, ?4, COALESCE(?5, ''), ?6)
       ON CONFLICT (id) DO UPDATE SET name = ?2, number = ?3, position = ?4, phone = COALESCE(?5, phone), active = ?6`,
    ).bind(
      id,
      text(b.name, 'tên cầu thủ', 60),
      b.number == null ? null : int(b.number, 'Số áo', 0, 99),
      position(b.position),
      phone,
      active,
    ),
  ];
  if (!active) statements.push(db.prepare('DELETE FROM lineup WHERE player_id = ?').bind(id));
  return statements;
}

function saveLineup(db, body) {
  const spots = list(body, 'Đội hình').map((s) => ({
    player_id: text(s.player_id, 'cầu thủ', 36),
    x: int(s.x, 'Toạ độ', 0, 100),
    y: int(s.y, 'Toạ độ', 0, 100),
  }));
  // Bỏ người đã nghỉ, vì người lưu có thể đang mở bản cũ.
  return [
    db.prepare('DELETE FROM lineup'),
    db.prepare(
      `INSERT INTO lineup (player_id, x, y)
       SELECT value ->> 'player_id', value ->> 'x', value ->> 'y' FROM json_each(?)
       WHERE value ->> 'player_id' NOT IN (SELECT id FROM players WHERE active = 0)`,
    ).bind(JSON.stringify(spots)),
  ];
}

export default {
  read: ({ db, permissions, can }) => ({
    // Trang nào cũng cần tên cầu thủ, nên chỉ cần có một quyền bất kỳ là xem được danh sách.
    // Số điện thoại chỉ trả về khi có quyền, vì ai có link cũng gọi được API này.
    players: permissions.length > 0 && db.prepare(`SELECT id, name, number, position, active${can('players.phone') ? ', phone' : ''} FROM players ORDER BY number IS NULL, number, name`),
    lineup: can('lineup.view') && db.prepare('SELECT * FROM lineup'),
  }),
  routes: [
    ...crud('players', {
      module: 'players',
      save: savePlayer,
      what: 'cầu thủ',
      snapshot: PLAYER_SNAPSHOT,
      conflict: 'Cầu thủ đã có trong trận đấu hoặc đợt thu nên không xoá được. Hãy chuyển sang "Đã nghỉ".',
    }),
    ['PUT', 'lineup', 'lineup.edit', async (ctx) => {
      await ctx.db.batch(record(ctx, { what: 'đội hình', id: 'lineup', snapshot: LINEUP_SNAPSHOT }, saveLineup(ctx.db, await ctx.json())));
    }],
  ],
};
