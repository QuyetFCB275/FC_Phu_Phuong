// Cầu thủ và đội hình ra sân.
import { crud } from '../lib/crud.js';
import { HttpError } from '../lib/http.js';
import { int, list, text } from '../lib/validate.js';

const POSITIONS = ['', 'GK', 'DF', 'MF', 'FW'];

function position(value) {
  if (!POSITIONS.includes(value)) throw new HttpError(400, 'Vị trí không hợp lệ');
  return value;
}

function savePlayer(db, id, b) {
  const active = b.active ? 1 : 0;
  const statements = [
    db.prepare(
      `INSERT INTO players (id, name, number, position, phone, active) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (id) DO UPDATE SET name = ?2, number = ?3, position = ?4, phone = ?5, active = ?6`,
    ).bind(
      id,
      text(b.name, 'tên cầu thủ', 60),
      b.number == null ? null : int(b.number, 'Số áo', 0, 99),
      position(b.position),
      text(b.phone, 'số điện thoại', 20, false),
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
  return [
    db.prepare('DELETE FROM lineup'),
    db.prepare(
      `INSERT INTO lineup (player_id, x, y)
       SELECT value ->> 'player_id', value ->> 'x', value ->> 'y' FROM json_each(?)`,
    ).bind(JSON.stringify(spots)),
  ];
}

export default {
  read: ({ db, admin }) => ({
    // Số điện thoại chỉ trả về cho quản lý, vì ai có link cũng gọi được API này.
    players: db.prepare(`SELECT id, name, number, position, active${admin ? ', phone' : ''} FROM players ORDER BY number IS NULL, number, name`),
    lineup: db.prepare('SELECT * FROM lineup'),
  }),
  routes: [
    ...crud('players', {
      save: savePlayer,
      conflict: 'Cầu thủ đã có trong trận đấu hoặc đợt thu nên không xoá được. Hãy chuyển sang "Đã nghỉ".',
    }),
    ['PUT', 'lineup', 'admin', async ({ db, json }) => { await db.batch(saveLineup(db, await json())); }],
  ],
};
