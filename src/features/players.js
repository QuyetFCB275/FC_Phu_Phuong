// Cầu thủ, hồ sơ cá nhân và đội hình ra sân.
// File ảnh đại diện nằm trong KV (PHOTOS), khoá "avatar-<mã ảnh>". Đổi ảnh thì đổi mã, nên không bao giờ thấy ảnh cũ do lưu tạm.
import { crud } from '../lib/crud.js';
import { nameList, record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { readForm, readJpeg, sendPhoto } from '../lib/photos.js';
import { int, list, text } from '../lib/validate.js';

const POSITIONS = ['', 'GK', 'DF', 'MF', 'FW'];
const AVATAR_MAX_BYTES = 300_000;

const PLAYER_SNAPSHOT = `SELECT json_object('Tên', name, 'Số áo', number,
  'Vị trí', CASE position WHEN 'GK' THEN 'Thủ môn' WHEN 'DF' THEN 'Hậu vệ' WHEN 'MF' THEN 'Tiền vệ' WHEN 'FW' THEN 'Tiền đạo' ELSE 'Chưa rõ' END,
  'Điện thoại', phone, 'Mô tả', bio, 'Ảnh đại diện', CASE WHEN avatar IS NULL THEN '' ELSE 'ảnh ' || substr(avatar, 1, 4) END,
  'Trạng thái', CASE active WHEN 1 THEN 'Đang đá' ELSE 'Đã nghỉ' END) FROM players WHERE id = ?1`;
export const PLAYER = { what: 'cầu thủ', snapshot: PLAYER_SNAPSHOT };
// Chỉ có tên, nên đổi chỗ đứng trên sân thì không tính là thay đổi.
const LINEUP_SNAPSHOT = `SELECT json_object('Ra sân', ${nameList('SELECT p.name FROM lineup l JOIN players p ON p.id = l.player_id')})`;

function position(value) {
  if (!POSITIONS.includes(value)) throw new HttpError(400, 'Vị trí không hợp lệ');
  return value;
}

const readBio = (b) => text(b.bio, 'mô tả', 500, false);
const readPhone = (b) => text(b.phone, 'số điện thoại', 20, false);
const readBasics = (b) => [text(b.name, 'tên cầu thủ', 60), b.number == null ? null : int(b.number, 'Số áo', 0, 99), position(b.position)];

export function savePlayer(db, id, b, { can }) {
  const active = b.active ? 1 : 0;
  // null là giữ giá trị đang có: người gửi không đổi, hoặc không có quyền xem số điện thoại.
  const phone = b.phone === undefined || !can('players.phone') ? null : readPhone(b);
  const bio = b.bio === undefined ? null : readBio(b);
  const statements = [
    db.prepare(
      `INSERT INTO players (id, name, number, position, phone, bio, active) VALUES (?1, ?2, ?3, ?4, COALESCE(?5, ''), COALESCE(?6, ''), ?7)
       ON CONFLICT (id) DO UPDATE SET name = ?2, number = ?3, position = ?4, phone = COALESCE(?5, phone), bio = COALESCE(?6, bio), active = ?7`,
    ).bind(id, ...readBasics(b), phone, bio, active),
  ];
  if (!active) statements.push(db.prepare('DELETE FROM lineup WHERE player_id = ?').bind(id));
  return statements;
}

// Người đã gắn với cầu thủ tự sửa hồ sơ của mình. Đang đá hay đã nghỉ thì do quản lý đặt.
async function saveMyProfile(ctx) {
  const { db, user, json } = ctx;
  const b = await json();
  if (!user.player_id) throw new HttpError(400, 'Chỉ người trong đội bóng mới sửa được hồ sơ. Hãy nhờ quản lý thêm bạn vào đội.');
  const update = db.prepare('UPDATE players SET name = ?2, number = ?3, position = ?4, phone = ?5, bio = ?6 WHERE id = ?1')
    .bind(user.player_id, ...readBasics(b), readPhone(b), readBio(b));
  await db.batch(record(ctx, { ...PLAYER, id: user.player_id }, [update]));
}

const avatarOf = (db, id) => db.prepare('SELECT avatar FROM players WHERE id = ?').bind(id).first();
const deleteAvatarFile = (env, avatar) => avatar && env.PHOTOS.delete(`avatar-${avatar}`);

// readFile trả về ảnh mới, hoặc null để bỏ ảnh. Chỉ đổi được ảnh của mình, trừ khi có quyền sửa cầu thủ.
const changeAvatar = (readFile) => async (ctx) => {
  const { env, db, user, can, params: { id } } = ctx;
  if (user.player_id !== id && !can('players.edit')) throw new HttpError(401, 'Bạn chỉ đổi được ảnh đại diện của mình.');
  const old = await avatarOf(db, id);
  if (!old) throw new HttpError(404, 'Cầu thủ này không còn trong danh sách. Tải lại trang để xem bản mới.');
  const file = await readFile(ctx);
  const avatar = file && crypto.randomUUID();
  if (file) await env.PHOTOS.put(`avatar-${avatar}`, file);
  await db.batch(record(ctx, { ...PLAYER, id }, [db.prepare('UPDATE players SET avatar = ? WHERE id = ?').bind(avatar, id)]));
  await deleteAvatarFile(env, old.avatar);
};

// Ảnh đã bị thay hoặc xoá thì không mở lại được bằng địa chỉ cũ.
async function readAvatar({ env, db, params: { id, avatar } }) {
  if ((await avatarOf(db, id))?.avatar !== avatar) throw new HttpError(404, 'Không tìm thấy ảnh');
  return sendPhoto(env, `avatar-${avatar}`);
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

const [SAVE_PLAYER, [, , , deletePlayer]] = crud('players', {
  module: 'players', save: savePlayer, ...PLAYER,
  conflict: 'Cầu thủ đã có trong trận đấu hoặc đợt thu nên không xoá được. Hãy chuyển sang "Đã nghỉ".',
});

export default {
  read: ({ db, user, permissions, can }) => ({
    // Trang nào cũng cần tên cầu thủ, nên chỉ cần có một quyền bất kỳ là xem được danh sách.
    // Số điện thoại chỉ trả về khi có quyền, vì ai có link cũng gọi được API này.
    players: permissions.length > 0 && db.prepare(`SELECT id, name, number, position, active${can('players.view') ? ', bio, avatar' : ''}${can('players.phone') ? ', phone' : ''} FROM players ORDER BY number IS NULL, number, name`),
    // Hồ sơ riêng của người đang xem: một dòng, hoặc rỗng nếu chưa gắn với cầu thủ.
    me: Boolean(user?.roles.length && user.player_id) && db.prepare('SELECT phone, bio, avatar FROM players WHERE id = ?').bind(user.player_id),
    lineup: can('lineup.view') && db.prepare('SELECT * FROM lineup'),
  }),
  routes: [
    SAVE_PLAYER,
    ['DELETE', 'players/:id', 'players.delete', async (ctx) => {
      const old = await avatarOf(ctx.db, ctx.params.id);
      await deletePlayer(ctx);
      await deleteAvatarFile(ctx.env, old?.avatar);
    }],
    ['GET', 'players/:id/avatar/:avatar', 'players.view', readAvatar],
    ['PUT', 'players/:id/avatar', 'approved', changeAvatar(async ({ request }) => readJpeg(await readForm(request), 'avatar', AVATAR_MAX_BYTES))],
    ['DELETE', 'players/:id/avatar', 'approved', changeAvatar(() => null)],
    ['PUT', 'me', 'approved', saveMyProfile],
    ['PUT', 'lineup', 'lineup.edit', async (ctx) => {
      await ctx.db.batch(record(ctx, { what: 'đội hình', id: 'lineup', snapshot: LINEUP_SNAPSHOT }, saveLineup(ctx.db, await ctx.json())));
    }],
  ],
};
