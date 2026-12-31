const SESSION_SECONDS = 30 * 24 * 3600;
const AUDIT_SECONDS = 90 * 24 * 3600;
const POSITIONS = ['', 'GK', 'DF', 'MF', 'FW'];
const TABLES = ['players', 'matches', 'dues', 'transactions', 'events'];
const ROLES = ['pending', 'member', 'admin'];
const PHOTO_MAX_BYTES = { full: 2_000_000, thumb: 200_000 };

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// --- Kiểm tra dữ liệu gửi lên ---

function text(value, label, max, required = true) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (required && !s) throw new HttpError(400, `Thiếu ${label}`);
  if (s.length > max) throw new HttpError(400, `${label} dài quá ${max} ký tự`);
  return s;
}

function int(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${label} phải là số từ ${min} đến ${max}`);
  }
  return value;
}

function date(value) {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  if (!ok || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'Ngày không hợp lệ');
  }
  return value;
}

function position(value) {
  if (!POSITIONS.includes(value)) throw new HttpError(400, 'Vị trí không hợp lệ');
  return value;
}

function list(value, label) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} không hợp lệ`);
  return value;
}

const money = (value) => int(value, 'Số tiền', 1, 1_000_000_000);

// --- Đăng nhập bằng mật khẩu quản lý: cookie "<hạn dùng>.<chữ ký HMAC>", khoá ký là ADMIN_PASSWORD.
// Đổi mật khẩu thì mọi phiên đăng nhập cũ hết hiệu lực. ---

const bytes = (s) => new TextEncoder().encode(s);
const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
const now = () => Math.floor(Date.now() / 1000);

const hmacKey = (secret) =>
  crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

async function sign(secret, message) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), bytes(message));
  return toHex(sig);
}

async function verify(secret, message, hex) {
  const sig = new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
  return crypto.subtle.verify('HMAC', await hmacKey(secret), sig, bytes(message));
}

function readCookie(request, name) {
  const cookies = (request.headers.get('Cookie') ?? '').split('; ');
  return cookies.find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}

function cookie(request, name, value, maxAge, sameSite = 'Strict') {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`;
}

const hashToken = async (token) => toHex(await crypto.subtle.digest('SHA-256', bytes(token)));

// Trả về người đang đăng nhập, hoặc null nếu là khách.
async function currentUser(request, env) {
  const session = readCookie(request, 'session');
  const signed = session.match(/^(\d+)\.([0-9a-f]{64})$/);
  if (signed) {
    const valid = env.ADMIN_PASSWORD && Number(signed[1]) > now() && (await verify(env.ADMIN_PASSWORD, signed[1], signed[2]));
    return valid ? { name: 'Quản lý', email: '', role: 'admin' } : null;
  }
  if (!/^[0-9a-f]{64}$/.test(session)) return null;
  return env.DB.prepare(
    'SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?',
  ).bind(await hashToken(session), now()).first();
}

const clientIp = (request) => request.headers.get('CF-Connecting-IP') ?? 'local';

// Các câu lệnh ghi một dòng nhật ký và dọn những dòng quá 90 ngày.
function auditLogin(request, env, { method, ok, name = '', email = '' }) {
  return [
    env.DB.prepare('INSERT INTO logins (at, method, ok, name, email, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(now(), method, ok ? 1 : 0, name, email, clientIp(request), (request.headers.get('User-Agent') ?? '').slice(0, 300)),
    env.DB.prepare('DELETE FROM logins WHERE at <= ?').bind(now() - AUDIT_SECONDS),
  ];
}

async function login(request, env, body) {
  if (!env.ADMIN_PASSWORD) throw new HttpError(500, 'Chưa cấu hình ADMIN_PASSWORD');
  if (!(await env.LOGIN_LIMITER.limit({ key: clientIp(request) })).success) {
    throw new HttpError(429, 'Thử quá nhiều lần, đợi một phút rồi thử lại');
  }
  const password = text(body.password, 'mật khẩu', 200);
  const ok = await verify(password, 'login', await sign(env.ADMIN_PASSWORD, 'login'));
  await env.DB.batch(auditLogin(request, env, { method: 'password', ok }));
  if (!ok) throw new HttpError(401, 'Sai mật khẩu');
  const expires = String(now() + SESSION_SECONDS);
  const token = `${expires}.${await sign(env.ADMIN_PASSWORD, expires)}`;
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', token, SESSION_SECONDS) } });
}

async function logout(request, env) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(readCookie(request, 'session'))).run();
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(request, 'session', '', 0) } });
}

// --- Đăng nhập bằng Google (OAuth 2.0, authorization code) ---

const callbackUrl = (request) => `${new URL(request.url).origin}/api/auth/callback`;

function redirect(location, ...cookies) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

function googleStart(request, env) {
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(404, 'Chưa cấu hình đăng nhập Google');
  const state = randomToken();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  // Lax: Google chuyển hướng về từ trang khác, cookie Strict sẽ không được gửi kèm.
  return redirect(url.href, cookie(request, 'oauth_state', state, 600, 'Lax'));
}

async function googleProfile(request, env, code) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(request),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Google từ chối mã đăng nhập: ${res.status} ${await res.text()}`);
  // id_token nhận thẳng từ Google qua HTTPS nên không cần kiểm tra chữ ký.
  const payload = (await res.json()).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const profile = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))));
  if (profile.aud !== env.GOOGLE_CLIENT_ID || !profile.email_verified) throw new Error('id_token không hợp lệ');
  return profile;
}

async function googleCallback(request, env) {
  const clearState = cookie(request, 'oauth_state', '', 0, 'Lax');
  try {
    const params = new URL(request.url).searchParams;
    if (params.get('error') === 'access_denied') return redirect('/', clearState);
    const state = readCookie(request, 'oauth_state');
    if (!state || state !== params.get('state')) throw new Error('state không khớp');
    const profile = await googleProfile(request, env, params.get('code'));
    const token = randomToken();
    const name = (profile.name || profile.email).slice(0, 100);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, email, name) VALUES (?1, ?2, ?3)
         ON CONFLICT (id) DO UPDATE SET email = ?2, name = ?3`,
      ).bind(profile.sub, profile.email, name),
      env.DB.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now()),
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)')
        .bind(await hashToken(token), profile.sub, now() + SESSION_SECONDS),
      ...auditLogin(request, env, { method: 'google', ok: true, name, email: profile.email }),
    ]);
    return redirect('/', clearState, cookie(request, 'session', token, SESSION_SECONDS));
  } catch (e) {
    console.error(e);
    return redirect('/?login=failed', clearState);
  }
}

// --- Đọc ---

async function readAll(env, user) {
  const db = env.DB;
  const admin = user?.role === 'admin';
  const member = admin || user?.role === 'member';
  const [players, lineup, matches, stats, dues, duePlayers, transactions, events, photos] = (
    await db.batch([
      // Số điện thoại chỉ trả về cho quản lý, vì ai có link cũng gọi được API này.
      db.prepare(`SELECT id, name, number, position, active${admin ? ', phone' : ''} FROM players ORDER BY number IS NULL, number, name`),
      db.prepare('SELECT * FROM lineup'),
      db.prepare('SELECT * FROM matches ORDER BY date DESC, rowid DESC'),
      db.prepare('SELECT * FROM match_stats'),
      db.prepare('SELECT * FROM dues ORDER BY date DESC, rowid DESC'),
      db.prepare('SELECT * FROM due_players'),
      db.prepare('SELECT * FROM transactions ORDER BY date DESC, rowid DESC'),
      db.prepare('SELECT * FROM events ORDER BY date DESC, rowid DESC'),
      db.prepare('SELECT * FROM photos ORDER BY rowid'),
    ])
  ).map((r) => r.results);
  return {
    user, admin, member, googleLogin: Boolean(env.GOOGLE_CLIENT_ID),
    players, lineup, matches, stats,
    // Quỹ và ảnh chỉ dành cho thành viên đã duyệt.
    ...(member
      ? { dues, duePlayers, transactions, events, photos }
      : { dues: [], duePlayers: [], transactions: [], events: [], photos: [] }),
    users: admin ? (await db.prepare("SELECT * FROM users ORDER BY role = 'pending' DESC, name").all()).results : [],
    logins: admin ? (await db.prepare('SELECT * FROM logins ORDER BY at DESC, rowid DESC LIMIT 200').all()).results : [],
  };
}

// --- Ghi: mỗi hàm trả về các câu lệnh chạy chung trong một transaction. ---

const save = {
  players(db, id, b) {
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
  },

  matches(db, id, b) {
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
  },

  dues(db, id, b) {
    const ids = list(b.player_ids, 'Danh sách người đóng').map((p) => text(p, 'cầu thủ', 36));
    if (!ids.length) throw new HttpError(400, 'Chọn ít nhất một người đóng');
    return [
      db.prepare(
        `INSERT INTO dues (id, date, title, amount) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (id) DO UPDATE SET date = ?2, title = ?3, amount = ?4`,
      ).bind(id, date(b.date), text(b.title, 'tên đợt thu', 100), money(b.amount)),
      // Người đã đóng thì giữ lại, để sửa đợt thu không làm mất tiền đã ghi nhận.
      db.prepare(
        `DELETE FROM due_players
         WHERE due_id = ?1 AND paid = 0 AND player_id NOT IN (SELECT value FROM json_each(?2))`,
      ).bind(id, JSON.stringify(ids)),
      db.prepare('INSERT OR IGNORE INTO due_players (due_id, player_id) SELECT ?1, value FROM json_each(?2)')
        .bind(id, JSON.stringify(ids)),
    ];
  },

  transactions(db, id, b) {
    if (b.kind !== 'in' && b.kind !== 'out') throw new HttpError(400, 'Loại giao dịch không hợp lệ');
    return [
      db.prepare(
        `INSERT INTO transactions (id, date, kind, amount, description) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (id) DO UPDATE SET date = ?2, kind = ?3, amount = ?4, description = ?5`,
      ).bind(id, date(b.date), b.kind, money(b.amount), text(b.description, 'nội dung', 200)),
    ];
  },

  events(db, id, b) {
    return [
      db.prepare(
        `INSERT INTO events (id, date, title, description) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (id) DO UPDATE SET date = ?2, title = ?3, description = ?4`,
      ).bind(id, date(b.date), text(b.title, 'tên sự kiện', 100), text(b.description, 'mô tả', 500, false)),
    ];
  },
};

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

// --- Ảnh: trình duyệt đã thu nhỏ và đổi sang JPEG trước khi gửi. ---

async function readPhoto(env, id, size) {
  const photo = await env.PHOTOS.get(`${id}/${size}`, 'stream');
  if (!photo) throw new HttpError(404, 'Không tìm thấy ảnh');
  return new Response(photo, {
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}

async function savePhoto(request, env, id) {
  const form = await request.formData().catch(() => null);
  if (!form) throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  const eventId = text(form.get('event_id'), 'sự kiện', 36);
  const files = {};
  for (const [size, max] of Object.entries(PHOTO_MAX_BYTES)) {
    const file = form.get(size);
    if (!(file instanceof Blob)) throw new HttpError(400, 'Thiếu ảnh');
    if (file.size > max) throw new HttpError(413, 'Ảnh quá lớn');
    files[size] = await file.arrayBuffer();
    const [a, b, c] = new Uint8Array(files[size]);
    if (a !== 0xff || b !== 0xd8 || c !== 0xff) throw new HttpError(400, 'Ảnh phải là JPEG');
  }
  if (!(await env.DB.prepare('SELECT 1 FROM events WHERE id = ?').bind(eventId).first())) {
    throw new HttpError(404, 'Sự kiện này không còn nữa');
  }
  await Promise.all(Object.entries(files).map(([size, file]) => env.PHOTOS.put(`${id}/${size}`, file)));
  await env.DB.prepare('INSERT INTO photos (id, event_id) VALUES (?, ?)').bind(id, eventId).run();
}

async function deletePhoto(env, id) {
  await Promise.all(Object.keys(PHOTO_MAX_BYTES).map((size) => env.PHOTOS.delete(`${id}/${size}`)));
  await env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
}

const CONFLICTS = {
  events: 'Sự kiện vẫn còn ảnh nên chưa xoá được. Tải lại trang rồi thử lại.',
  players: 'Cầu thủ đã có trong trận đấu hoặc đợt thu nên không xoá được. Hãy chuyển sang "Đã nghỉ".',
};

async function handleApi(request, env) {
  const { method } = request;
  const [resource, id, sub, subId] = new URL(request.url).pathname.split('/').slice(2);
  if (method === 'GET' && resource === 'auth' && id === 'google') return googleStart(request, env);
  if (method === 'GET' && resource === 'auth' && id === 'callback') return googleCallback(request, env);

  const user = await currentUser(request, env);
  const admin = user?.role === 'admin';
  if (method === 'GET' && resource === 'data') {
    // Ghi tối đa 5 phút một lần để đỡ tốn lượt ghi.
    if (user?.id) {
      await env.DB.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2 AND last_seen <= ?1 - 300').bind(now(), user.id).run();
    }
    return Response.json(await readAll(env, user));
  }
  if (method === 'GET' && resource === 'photos' && PHOTO_MAX_BYTES[sub]) {
    if (!admin && user?.role !== 'member') throw new HttpError(401, 'Chỉ thành viên đã duyệt được xem ảnh');
    return readPhoto(env, id, sub);
  }
  if (method === 'PUT' && resource === 'photos' && id && !sub) {
    if (!admin) throw new HttpError(401, 'Cần đăng nhập quản lý');
    await savePhoto(request, env, text(id, 'id', 36));
    return Response.json({ ok: true });
  }

  const body = method === 'DELETE' ? null : await request.json().catch(() => null);
  if (method !== 'DELETE' && (body === null || typeof body !== 'object')) {
    throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  }
  if (method === 'POST' && resource === 'login') return login(request, env, body);
  if (method === 'POST' && resource === 'logout') return logout(request, env);

  if (!admin) throw new HttpError(401, 'Cần đăng nhập quản lý');

  if (method === 'PUT' && resource === 'lineup') {
    await env.DB.batch(saveLineup(env.DB, body));
  } else if (method === 'PUT' && resource === 'dues' && sub === 'players' && subId) {
    const { meta } = await env.DB.prepare('UPDATE due_players SET paid = ? WHERE due_id = ? AND player_id = ?')
      .bind(body.paid ? 1 : 0, id, subId).run();
    if (!meta.changes) throw new HttpError(404, 'Không tìm thấy khoản đóng này');
  } else if (method === 'PUT' && resource === 'users' && id && !sub) {
    if (!ROLES.includes(body.role)) throw new HttpError(400, 'Quyền không hợp lệ');
    const { meta } = await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(body.role, id).run();
    if (!meta.changes) throw new HttpError(404, 'Không tìm thấy tài khoản này');
  } else if (method === 'DELETE' && resource === 'users' && id && !sub) {
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
  } else if (method === 'DELETE' && resource === 'photos' && id && !sub) {
    await deletePhoto(env, id);
  } else if (TABLES.includes(resource) && id && !sub && method === 'PUT') {
    await env.DB.batch(save[resource](env.DB, text(id, 'id', 36), body));
  } else if (TABLES.includes(resource) && id && !sub && method === 'DELETE') {
    await env.DB.prepare(`DELETE FROM ${resource} WHERE id = ?`).bind(id).run();
  } else {
    throw new HttpError(404, 'Không có API này');
  }
  return Response.json({ ok: true });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    try {
      return await handleApi(request, env);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (/FOREIGN KEY/.test(e.message)) {
        const error = request.method === 'DELETE'
          ? CONFLICTS[pathname.split('/')[2]]
          : 'Có cầu thủ không còn trong danh sách. Tải lại trang rồi thử lại.';
        return Response.json({ error }, { status: 409 });
      }
      console.error(e);
      return Response.json({ error: 'Lỗi máy chủ' }, { status: 500 });
    }
  },
};
