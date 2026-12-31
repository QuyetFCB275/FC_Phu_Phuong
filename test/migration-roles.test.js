// Chuyển từ mức quyền cũ (users.role, users.areas) sang vai trò, trên database đã có dữ liệu.
// Không import helpers.js vì file đó áp dụng hết migration lên database trống.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/worker.js';

let proxy;
let db;

before(async () => {
  proxy = await getPlatformProxy({ persist: false });
  db = proxy.env.DB;
});
after(() => proxy.dispose());

const dir = new URL('../migrations/', import.meta.url);
async function migrate(wanted) {
  const sql = readdirSync(dir).sort().filter((f) => wanted(f.slice(0, 4))).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n').replace(/--.*$/gm, '');
  await db.batch(sql.split(';').filter((s) => s.trim()).map((s) => db.prepare(s)));
}
const all = async (sql) => (await db.prepare(sql).all()).results;

const TOKEN = 'a'.repeat(64);
const TABLES = {
  players: 'SELECT * FROM players ORDER BY id',
  lineup: 'SELECT * FROM lineup',
  dues: 'SELECT * FROM dues',
  due_players: 'SELECT * FROM due_players ORDER BY player_id',
  sessions: 'SELECT * FROM sessions ORDER BY token_hash',
  logins: 'SELECT * FROM logins',
  changes: 'SELECT * FROM changes',
  users: 'SELECT id, email, name, last_seen, player_id FROM users ORDER BY id',
};
const snapshot = async () => Object.fromEntries(await Promise.all(Object.entries(TABLES).map(async ([name, sql]) => [name, await all(sql)])));

test('migration 0009 chuyển đúng vai trò và không làm mất dữ liệu', async () => {
  await migrate((n) => n < '0009');
  const user = (id, role, areas, playerId = null) =>
    db.prepare('INSERT INTO users (id, email, name, role, last_seen, player_id, areas) VALUES (?1, ?1, ?1, ?2, 5, ?3, ?4)').bind(id, role, playerId, JSON.stringify(areas));
  const session = (token, id) =>
    db.prepare('INSERT INTO sessions VALUES (?, ?, 9999999999)').bind(createHash('sha256').update(token).digest('hex'), id);
  await db.batch([
    db.prepare("INSERT INTO players (id, name, number, position, phone) VALUES ('p1', 'Nam', 10, 'FW', '0900000000'), ('p2', 'Hùng', 1, 'GK', '')"),
    db.prepare("INSERT INTO lineup VALUES ('p1', 50, 50)"),
    db.prepare("INSERT INTO dues VALUES ('d1', '2026-12-01', 'Quỹ tháng 12', 100000)"),
    db.prepare("INSERT INTO due_players VALUES ('d1', 'p1', 1), ('d1', 'p2', 0)"),
    db.prepare("INSERT INTO logins VALUES (1, 'google', 1, 'Nam', 'nam', 'local', '')"),
    db.prepare("INSERT INTO changes (id, at, who, email, what) VALUES ('c1', 1, 'Nam', 'nam', 'cầu thủ')"),
    user('cho', 'pending', []),
    user('cho-co-viec', 'pending', ['fund']),
    user('thanh-vien', 'member', [], 'p2'),
    user('doi-truong', 'member', ['team']),
    user('moi-viec', 'member', ['fund', 'team', 'photos'], 'p1'),
    user('quan-ly', 'admin', []),
    user('quan-ly-co-viec', 'admin', ['fund']),
    session(TOKEN, 'moi-viec'),
    session('b'.repeat(64), 'cho'),
  ]);
  const old = await snapshot();

  await migrate((n) => n === '0009');

  assert.deepEqual(await snapshot(), old);
  assert.deepEqual((await all('SELECT id FROM roles ORDER BY rowid')).map((r) => r.id), ['guest', 'member', 'treasurer', 'captain', 'photographer', 'admin']);
  const roles = {};
  for (const r of await all('SELECT * FROM user_roles ORDER BY user_id, role_id')) (roles[r.user_id] ??= []).push(r.role_id);
  assert.deepEqual(roles, {
    'doi-truong': ['captain', 'member'],
    'moi-viec': ['captain', 'member', 'photographer', 'treasurer'],
    'quan-ly': ['admin'],
    'quan-ly-co-viec': ['admin'],
    'thanh-vien': ['member'],
  });
  const columns = (await all('PRAGMA table_info(users)')).map((c) => c.name);
  assert.deepEqual([columns.includes('role'), columns.includes('areas')], [false, false]);

  // Code mới cần cả các migration sau này.
  await migrate((n) => n > '0009');
  // Người đang đăng nhập không phải đăng nhập lại và vẫn thấy đúng phần của mình.
  const res = await worker.fetch(new Request('https://fc.test/api/data', { headers: { Cookie: `session=${TOKEN}` } }), { DB: db });
  const d = await res.json();
  assert.deepEqual([d.user.id, d.user.player_id, d.dues.length, d.duePlayers.length, d.me], ['moi-viec', 'p1', 1, 2, [{ phone: '0900000000', bio: '', avatar: null }]]);
  assert.deepEqual(d.duePlayers.map((x) => [x.player_id, x.paid, x.paid_amount]).sort(), [['p1', 1, 100000], ['p2', 0, 0]], 'migration 0012 điền tiền cho người đã đóng');
  assert.deepEqual(d.user.roles.map((r) => r.id).sort(), ['captain', 'member', 'photographer', 'treasurer']);
});
