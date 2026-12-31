const POSITIONS = { '': 'Chưa rõ', GK: 'Thủ môn', DF: 'Hậu vệ', MF: 'Tiền vệ', FW: 'Tiền đạo' };
const START_Y = { '': 47, GK: 91, DF: 71, MF: 47, FW: 20 };
const $ = (selector, root = document) => root.querySelector(selector);

// --- HTML: mọi giá trị chèn vào h`` đều được escape, trừ kết quả của h`` khác. ---
class Html {
  constructor(value) { this.value = value; }
}
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function render(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(render).join('');
  return v instanceof Html ? v.value : String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}
const h = (strings, ...values) => new Html(String.raw({ raw: strings }, ...values.map(render)));

const vnd = (n) => `${n.toLocaleString('vi-VN')} đ`;
const day = (iso) => iso.split('-').reverse().join('/');
const today = () => new Date().toLocaleDateString('sv-SE');
const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

let data;
let draft = null; // đội hình đang sửa, chưa lưu
let sortBy = 'goals';
const openDues = new Set();
const playerOf = (id) => data.players.find((p) => p.id === id);
const label = (p) => (p.number == null ? p.name : `${p.number}. ${p.name}`);

// --- API ---
async function api(method, path, body) {
  const res = await fetch(`/api/${path}`, { method, body: body instanceof FormData ? body : body && JSON.stringify(body) }).catch(() => {
    throw new Error('Không kết nối được máy chủ');
  });
  const result = await res.json().catch(() => ({ error: 'Máy chủ trả lời không hợp lệ' }));
  if (!res.ok || result.error) throw new Error(result.error ?? 'Có lỗi xảy ra');
  return result;
}
async function reload() {
  data = await api('GET', 'data');
  if (!data.admin) draft = null;
  show();
}
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3500);
}

// --- Trang: Đội hình ---
function squadView() {
  const spots = draft ?? data.lineup;
  const active = data.players.filter((p) => p.active);
  const resting = data.players.filter((p) => !p.active);
  return h`<div class="squad">
    <section>
      <div class="head"><h2>Đội hình ra sân</h2><span class="muted">${spots.length} người</span></div>
      <div class="pitch ${draft && 'editing'}">
        <svg viewBox="0 0 75 100" aria-hidden="true">
          <path d="M3 3H72V97H3ZM3 50H72M20 3V17H55V3M20 97V83H55V97"/><circle cx="37.5" cy="50" r="9"/>
        </svg>
        ${spots.map((s) => {
          const p = playerOf(s.player_id);
          return h`<button class="token ${p.position}" data-token="${p.id}" style="left:${s.x}%;top:${s.y}%" ${draft ? '' : 'disabled'}><b>${p.number ?? '–'}</b><span>${p.name.split(/\s+/).slice(-2).join(' ')}</span></button>`;
        })}
      </div>
      ${draft
        ? h`<p class="muted">Chạm tên để cho vào hoặc ra sân, kéo số áo để đổi vị trí.</p>
          <div class="chips">${active.map((p) => h`<button class="chip" data-act="toggle-spot" data-id="${p.id}" aria-pressed="${spots.some((s) => s.player_id === p.id)}">${label(p)}</button>`)}</div>
          <div class="actions"><button class="primary" data-act="save-lineup">Lưu đội hình</button><button data-act="cancel-lineup">Huỷ</button></div>`
        : data.admin && active.length > 0 && h`<div><button data-act="edit-lineup">Xếp đội hình</button></div>`}
    </section>
    <section>
      <div class="head"><h2>Cầu thủ</h2>${data.admin && h`<button class="primary" data-act="edit" data-form="player">Thêm cầu thủ</button>`}</div>
      ${data.players.length
        ? h`<div class="card scroll"><table>
          <tr><th class="r">STT</th><th class="r">Số áo</th><th>Tên</th><th>Vị trí</th>${data.admin && h`<th>Điện thoại</th><th></th>`}</tr>
          ${[...active, ...resting].map((p, i) => h`<tr class="${!p.active && 'off'}">
            <td class="r">${i + 1}</td><td class="r"><span class="num">${p.number ?? '–'}</span></td>
            <td>${p.name}${!p.active && ' (đã nghỉ)'}</td><td class="nowrap">${POSITIONS[p.position]}</td>
            ${data.admin && h`<td>${p.phone && h`<a href="tel:${p.phone}">${p.phone}</a>`}</td><td class="r"><button class="link" data-act="edit" data-form="player" data-id="${p.id}">Sửa</button></td>`}
          </tr>`)}</table></div>`
        : h`<p class="card empty">Chưa có cầu thủ nào.${data.admin ? ' Bấm "Thêm cầu thủ" để bắt đầu.' : ' Quản lý đăng nhập để thêm.'}</p>`}
    </section>
  </div>`;
}

// --- Trang: Kết quả ---
const resultOf = (m) => Math.sign(m.goals_for - m.goals_against);
function namesWith(stats, field) {
  return stats.filter((s) => s[field]).map((s) => playerOf(s.player_id).name + (s[field] > 1 ? ` ×${s[field]}` : '')).join(', ');
}
function matchesView() {
  return h`<section>
    <div class="head"><h2>Kết quả</h2>${data.admin && h`<button class="primary" data-act="edit" data-form="match">Thêm trận</button>`}</div>
    ${data.matches.length
      ? h`<div class="card rows">${data.matches.map((m) => {
        const stats = data.stats.filter((s) => s.match_id === m.id);
        const r = resultOf(m);
        const lines = [['Ghi bàn', 'goals'], ['Kiến tạo', 'assists'], ['Thẻ vàng', 'yellow'], ['Thẻ đỏ', 'red']]
          .map(([title, field]) => [title, namesWith(stats, field)]).filter(([, names]) => names);
        return h`<article class="match">
          <div><div class="num score">${m.goals_for}–${m.goals_against}</div><span class="muted ${r > 0 ? 'win' : r < 0 && 'lose'}">${r > 0 ? 'Thắng' : r < 0 ? 'Thua' : 'Hoà'}</span></div>
          <div><h3>${m.opponent}</h3><p class="muted">${day(m.date)}${stats.length > 0 && `, ${stats.length} người ra sân`}</p>
            ${lines.map(([title, names]) => h`<p class="muted">${title}: ${names}</p>`)}${m.note && h`<p>${m.note}</p>`}</div>
          ${data.admin && h`<button class="link" data-act="edit" data-form="match" data-id="${m.id}">Sửa</button>`}
        </article>`;
      })}</div>`
      : h`<p class="card empty">Chưa có trận nào.</p>`}
  </section>`;
}

// --- Trang: Thống kê ---
const STAT_COLUMNS = { played: 'Trận', goals: 'Bàn', assists: 'Kiến tạo', yellow: 'Thẻ vàng', red: 'Thẻ đỏ' };
function statsView() {
  const count = (r) => data.matches.filter((m) => resultOf(m) === r).length;
  const rows = data.players.map((p) => {
    const mine = data.stats.filter((s) => s.player_id === p.id);
    const row = { p, played: mine.length };
    for (const f of ['goals', 'assists', 'yellow', 'red']) row[f] = sum(mine, (s) => s[f]);
    return row;
  }).filter((r) => r.played).sort((a, b) => b[sortBy] - a[sortBy] || b.goals - a.goals || b.assists - a.assists || a.played - b.played);
  return h`<section><h2>Thành tích đội</h2>
    <div class="card figures">
      <div><span class="num">${data.matches.length}</span>Trận</div>
      <div><span class="num win">${count(1)}</span>Thắng</div>
      <div><span class="num">${count(0)}</span>Hoà</div>
      <div><span class="num lose">${count(-1)}</span>Thua</div>
      <div><span class="num">${sum(data.matches, (m) => m.goals_for)}–${sum(data.matches, (m) => m.goals_against)}</span>Bàn thắng–thua</div>
    </div></section>
    <section><h2>Bảng xếp hạng cầu thủ</h2>
    ${rows.length
      ? h`<div class="card scroll"><table>
        <tr><th class="r">STT</th><th>Tên</th>${Object.entries(STAT_COLUMNS).map(([key, title]) => h`<th class="r" ${key === sortBy ? h`aria-sort="descending"` : ''}><button data-act="sort" data-key="${key}">${title}${key === sortBy && ' ↓'}</button></th>`)}</tr>
        ${rows.map((r, i) => h`<tr><td class="r">${i + 1}</td><td>${r.p.name}</td>${Object.keys(STAT_COLUMNS).map((key) => h`<td class="r">${key === sortBy ? h`<span class="num">${r[key]}</span>` : r[key]}</td>`)}</tr>`)}
      </table></div>`
      : h`<p class="card empty">Chưa có số liệu. Thống kê tự tính từ các trận đã nhập.</p>`}
  </section>`;
}

// --- Tài khoản ---
const ROLES = { pending: 'Chờ duyệt', member: 'Thành viên', admin: 'Quản lý' };
const lockedView = (what) => h`<section class="card empty"><p>${data.user ? `Tài khoản của bạn đang chờ quản lý duyệt. Được duyệt rồi bạn sẽ xem được ${what}.` : `Chỉ thành viên của đội xem được ${what}.`}</p>
  ${!data.user && h`<button class="primary" data-act="auth">Đăng nhập</button>`}</section>`;
const when = (seconds) => (seconds ? new Date(seconds * 1000).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : 'Chưa');
function device(ua) {
  const find = (pairs) => pairs.find(([, pattern]) => pattern.test(ua))?.[0];
  const os = find([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Mac OS/], ['Linux', /Linux/]]);
  const browser = find([['Zalo', /Zalo/i], ['Facebook', /FBAN|FBAV/], ['Cốc Cốc', /coc_coc/i], ['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
  return [browser, os].filter(Boolean).join(', ') || 'Không rõ';
}
function usersView() {
  if (!data.admin) return h`<p class="card empty">Chỉ quản lý xem được trang này.</p>`;
  return h`<section><h2>Thành viên</h2>
    <p class="muted">Người chờ duyệt chưa xem được quỹ và ảnh. Chỉ duyệt người bạn nhận ra email.</p>
    ${data.users.length
      ? h`<div class="card rows">${data.users.map((u) => h`<div class="user">
          <div><h3>${u.name}</h3><p class="muted">${u.email}</p><p class="muted">Vào lần cuối: ${when(u.last_seen)}</p></div>
          <div class="actions">${u.role === 'pending' && h`<button class="primary" data-act="approve" data-id="${u.id}">Duyệt</button>`}
            <select data-role-of="${u.id}" aria-label="Quyền của ${u.name}">${Object.entries(ROLES).map(([k, v]) => option(k, v, u.role))}</select>
            <button class="danger" data-act="delete-user" data-id="${u.id}">Xoá</button></div></div>`)}</div>`
      : h`<p class="card empty">Chưa có ai đăng nhập bằng Google.</p>`}
  </section>`;
}
function loginsView() {
  if (!data.admin) return h`<p class="card empty">Chỉ quản lý xem được trang này.</p>`;
  return h`<section><h2>Nhật ký đăng nhập</h2>
    <p class="muted">200 lần gần nhất, giữ trong 90 ngày. Khách xem web mà không đăng nhập thì không có ở đây.</p>
    ${data.logins.length
      ? h`<div class="card scroll"><table>
        <tr><th class="r">STT</th><th>Thời gian</th><th>Ai</th><th>Kết quả</th><th>Thiết bị</th><th>Địa chỉ IP</th></tr>
        ${data.logins.map((l, i) => h`<tr><td class="r">${i + 1}</td><td class="nowrap">${when(l.at)}</td>
          <td>${l.method === 'google' ? h`${l.name}<br><span class="muted">${l.email}</span>` : 'Mật khẩu quản lý'}</td>
          <td class="nowrap ${l.ok ? 'win' : 'lose'}">${l.ok ? 'Thành công' : 'Sai mật khẩu'}</td>
          <td class="nowrap" title="${l.user_agent}">${device(l.user_agent)}</td><td class="nowrap">${l.ip}</td></tr>`)}
      </table></div>`
      : h`<p class="card empty">Chưa có lần đăng nhập nào.</p>`}
  </section>`;
}

// --- Trang: Quỹ ---
function fundView() {
  if (!data.member) return lockedView('quỹ đội');
  const amountOf = new Map(data.dues.map((d) => [d.id, d.amount]));
  const owed = (paid) => sum(data.duePlayers.filter((x) => x.paid === paid), (x) => amountOf.get(x.due_id));
  const other = (kind) => sum(data.transactions.filter((t) => t.kind === kind), (t) => t.amount);
  const income = owed(1) + other('in');
  const balance = income - other('out');
  const debts = data.players.map((p) => {
    const unpaid = data.duePlayers.filter((x) => x.player_id === p.id && !x.paid);
    return { p, count: unpaid.length, total: sum(unpaid, (x) => amountOf.get(x.due_id)) };
  }).filter((d) => d.count).sort((a, b) => b.total - a.total);
  return h`<section><h2>Quỹ đội</h2>
    <div class="card figures">
      <div><span class="num ${balance < 0 && 'lose'}">${vnd(balance)}</span>Còn trong quỹ</div>
      <div><span class="num">${vnd(income)}</span>Đã thu</div>
      <div><span class="num">${vnd(other('out'))}</span>Đã chi</div>
      <div><span class="num">${vnd(owed(0))}</span>Chưa đóng</div>
    </div></section>
    ${debts.length > 0 && h`<section><h2>Ai chưa đóng</h2><div class="card rows debts">
      ${debts.map((d) => h`<div><span>${d.p.name} <span class="muted">${d.count} đợt</span></span><b>${vnd(d.total)}</b></div>`)}</div></section>`}
    <section>
      <div class="head"><h2>Đợt thu</h2>${data.admin && data.players.some((p) => p.active) && h`<button class="primary" data-act="edit" data-form="due">Tạo đợt thu</button>`}</div>
      ${data.dues.length
        ? h`<div class="card rows">${data.dues.map((d) => {
          const members = data.duePlayers.filter((x) => x.due_id === d.id);
          return h`<details class="due" data-due="${d.id}" ${openDues.has(d.id) ? 'open' : ''}>
            <summary><h3>${d.title}</h3><span>${members.filter((x) => x.paid).length}/${members.length} đã đóng</span></summary>
            <div class="body"><p class="muted">${day(d.date)}, mỗi người ${vnd(d.amount)}.${data.admin && ' Chạm tên để đánh dấu đã đóng.'}</p>
              <div class="chips">${data.players.filter((p) => members.some((x) => x.player_id === p.id)).map((p) => {
                const paid = members.find((x) => x.player_id === p.id).paid;
                return h`<button class="chip ${paid && 'paid'}" data-act="pay" data-due="${d.id}" data-id="${p.id}" data-paid="${paid}" ${data.admin ? '' : 'disabled'}>${paid ? '✓ ' : ''}${p.name}</button>`;
              })}</div>
              ${data.admin && h`<div><button data-act="edit" data-form="due" data-id="${d.id}">Sửa đợt thu</button></div>`}</div>
          </details>`;
        })}</div>`
        : h`<p class="card empty">Chưa có đợt thu nào.</p>`}
    </section>
    <section>
      <div class="head"><h2>Chi và thu khác</h2>${data.admin && h`<button class="primary" data-act="edit" data-form="transaction">Ghi khoản chi/thu</button>`}</div>
      ${data.transactions.length
        ? h`<div class="card scroll"><table>
          <tr><th class="r">STT</th><th>Ngày</th><th>Nội dung</th><th class="r">Số tiền</th>${data.admin && h`<th></th>`}</tr>
          ${data.transactions.map((t, i) => h`<tr><td class="r">${i + 1}</td><td>${day(t.date)}</td><td>${t.description}</td>
            <td class="r ${t.kind === 'in' ? 'win' : 'lose'}">${t.kind === 'in' ? '+' : '−'}${vnd(t.amount)}</td>
            ${data.admin && h`<td class="r"><button class="link" data-act="edit" data-form="transaction" data-id="${t.id}">Sửa</button></td>`}</tr>`)}
        </table></div>`
        : h`<p class="card empty">Chưa ghi khoản nào.</p>`}
    </section>`;
}

// --- Trang: Alumni (#alumni là danh sách sự kiện, #alumni/<id> là album của một sự kiện) ---
const photosOf = (eventId) => data.photos.filter((p) => p.event_id === eventId);
const photoUrl = (id, size) => `/api/photos/${id}/${size}`;
function alumniView(id) {
  if (!data.member) return lockedView('ảnh của đội');
  const event = data.events.find((e) => e.id === id);
  if (event) return albumView(event);
  return h`<section>
    <div class="head"><h2>Alumni</h2>${data.admin && h`<button class="primary" data-act="edit" data-form="event">Thêm sự kiện</button>`}</div>
    ${data.events.length
      ? h`<div class="albums">${data.events.map((e) => {
        const photos = photosOf(e.id);
        return h`<a class="card album" href="#alumni/${e.id}">
          <div class="cover">${photos.length ? h`<img src="${photoUrl(photos[0].id, 'thumb')}" alt="" loading="lazy">` : 'Chưa có ảnh'}</div>
          <div><h3>${e.title}</h3><p class="muted">${day(e.date)}, ${photos.length} ảnh</p></div></a>`;
      })}</div>`
      : h`<p class="card empty">Chưa có sự kiện nào.${data.admin && ' Thêm liên hoan, sinh nhật đội… rồi tải ảnh lên.'}</p>`}
  </section>`;
}
function albumView(e) {
  const photos = photosOf(e.id);
  return h`<section>
    <div><a href="#alumni">← Tất cả sự kiện</a></div>
    <div class="head"><div><h2>${e.title}</h2><p class="muted">${day(e.date)}, ${photos.length} ảnh</p></div>
      ${data.admin && h`<div class="actions"><button data-act="edit" data-form="event" data-id="${e.id}">Sửa sự kiện</button>
        <button class="primary" data-act="pick-photos" ${uploading ? 'disabled' : ''}>${uploading ? 'Đang tải ảnh…' : 'Tải ảnh lên'}</button>
        <input type="file" accept="image/*" multiple hidden data-event="${e.id}"></div>`}</div>
    ${e.description && h`<p>${e.description}</p>`}
    ${photos.length
      ? h`<div class="photos">${photos.map((p, i) => h`<button data-act="open-photo" data-id="${p.id}" aria-label="Xem ảnh ${i + 1}"><img src="${photoUrl(p.id, 'thumb')}" alt="" loading="lazy"></button>`)}</div>`
      : h`<p class="card empty">Chưa có ảnh nào.</p>`}
  </section>`;
}

// Thu nhỏ ảnh ngay trên máy người dùng. Vẽ lại qua canvas cũng bỏ luôn vị trí GPS trong ảnh gốc.
async function shrink(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', quality); });
}
async function uploadPhoto(eventId, file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('trình duyệt không đọc được định dạng này'); });
  const form = new FormData();
  form.set('event_id', eventId);
  form.set('full', await shrink(bitmap, 1600, 0.8));
  form.set('thumb', await shrink(bitmap, 400, 0.7));
  bitmap.close();
  await api('PUT', `photos/${crypto.randomUUID()}`, form);
}
let uploading = false;
async function uploadPhotos(eventId, files) {
  uploading = true;
  show();
  const failed = [];
  for (const [i, file] of files.entries()) {
    toast(`Đang tải ảnh ${i + 1}/${files.length}…`);
    await uploadPhoto(eventId, file).catch((e) => failed.push(`${file.name}: ${e.message}`));
  }
  uploading = false;
  toast(`Đã tải ${files.length - failed.length}/${files.length} ảnh`);
  await reload();
  if (failed.length) {
    dialog.innerHTML = render(h`<form method="dialog"><h2>${failed.length} ảnh chưa tải được</h2>${failed.map((f) => h`<p>${f}</p>`)}<div class="actions"><button class="primary">Đóng</button></div></form>`);
    dialog.showModal();
  }
}

const viewer = $('#viewer');
function openPhoto(id) {
  const photos = photosOf(data.photos.find((p) => p.id === id).event_id);
  const i = photos.findIndex((p) => p.id === id);
  const go = (step, title, text) => h`<button data-act="open-photo" data-step="${step}" data-id="${photos[i + step]?.id}" aria-label="${title}" ${photos[i + step] ? '' : 'disabled'}>${text}</button>`;
  viewer.innerHTML = render(h`<img src="${photoUrl(id, 'full')}" alt="Ảnh ${i + 1} trên ${photos.length}">
    <div class="tools">${go(-1, 'Ảnh trước', '←')}<span>${i + 1}/${photos.length}</span>${go(1, 'Ảnh sau', '→')}
    ${data.admin && h`<button data-act="delete-photo" data-id="${id}">Xoá ảnh</button>`}<button data-act="close-photo">Đóng</button></div>`);
  if (!viewer.open) viewer.showModal();
}
viewer.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (step) $(`[data-step="${step}"]`, viewer).click();
});

const VIEWS = { '#doi-hinh': squadView, '#ket-qua': matchesView, '#thong-ke': statsView, '#quy': fundView, '#alumni': alumniView, '#thanh-vien': usersView, '#nhat-ky': loginsView };
function show() {
  const [hash, id] = location.hash.split('/');
  const tab = VIEWS[hash] ? hash : '#doi-hinh';
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  $('#auth').hidden = false;
  const waiting = data.users.filter((u) => u.role === 'pending').length;
  $('#auth').textContent = data.user ? `Tài khoản${waiting ? ` (${waiting})` : ''}` : 'Đăng nhập';
  $('#view').innerHTML = render(VIEWS[tab](id));
}

// --- Biểu mẫu ---
const field = (title, name, value, attrs = '') => h`<label>${title}<input name="${name}" value="${value}" ${attrs}></label>`;
const moneyField = (value) => field('Số tiền (đ)', 'amount', value ? value.toLocaleString('vi-VN') : '', h`inputmode="numeric" data-money required`);
const dateField = (value) => field('Ngày', 'date', value ?? today(), h`type="date" required`);
const option = (value, title, current) => h`<option value="${value}" ${value === current ? 'selected' : ''}>${title}</option>`;
const digits = (s) => Number(s.replace(/\D/g, ''));

const FORMS = {
  player: {
    path: 'players', noun: 'cầu thủ', find: (id) => playerOf(id),
    body: (p) => h`${field('Tên', 'name', p?.name, h`required maxlength="60"`)}
      <div class="two">${field('Số áo', 'number', p?.number, h`type="number" min="0" max="99"`)}
        <label>Vị trí<select name="position">${Object.entries(POSITIONS).map(([k, v]) => option(k, v, p?.position))}</select></label></div>
      ${field('Điện thoại (chỉ quản lý thấy)', 'phone', p?.phone, h`type="tel" maxlength="20"`)}
      ${p && h`<label>Trạng thái<select name="active">${option('1', 'Đang đá', String(p.active))}${option('0', 'Đã nghỉ', String(p.active))}</select></label>`}`,
    read: (f) => ({ name: f.name.value, number: f.number.value === '' ? null : Number(f.number.value), position: f.position.value, phone: f.phone.value, active: f.active?.value !== '0' }),
  },
  match: {
    path: 'matches', noun: 'trận', find: (id) => data.matches.find((m) => m.id === id),
    body: (m) => {
      const stats = data.stats.filter((s) => s.match_id === m?.id);
      const players = data.players.filter((p) => p.active || stats.some((s) => s.player_id === p.id));
      return h`<div class="two">${dateField(m?.date)}${field('Đối thủ', 'opponent', m?.opponent, h`required maxlength="60"`)}</div>
        <div class="two">${field('Đội mình ghi', 'goals_for', m?.goals_for, h`type="number" min="0" max="99" required`)}${field('Đối thủ ghi', 'goals_against', m?.goals_against, h`type="number" min="0" max="99" required`)}</div>
        ${players.length > 0 && h`<table class="stats"><tr><th>Ra sân</th><th>Bàn</th><th>K.tạo</th><th>Vàng</th><th>Đỏ</th></tr>
          ${players.map((p) => {
            const s = stats.find((x) => x.player_id === p.id);
            const cell = (key, title, max) => h`<td><input type="number" min="0" max="${max}" data-stat="${key}" value="${s?.[key] || ''}" placeholder="0" aria-label="${title} của ${p.name}"></td>`;
            return h`<tr data-player="${p.id}"><td><label class="check"><input type="checkbox" ${s ? 'checked' : ''}>${label(p)}</label></td>
              ${cell('goals', 'Bàn', 99)}${cell('assists', 'Kiến tạo', 99)}${cell('yellow', 'Thẻ vàng', 2)}${cell('red', 'Thẻ đỏ', 1)}</tr>`;
          })}</table>`}
        ${field('Ghi chú', 'note', m?.note, h`maxlength="300"`)}`;
    },
    read: (f) => ({
      date: f.date.value, opponent: f.opponent.value, note: f.note.value,
      goals_for: Number(f.goals_for.value), goals_against: Number(f.goals_against.value),
      stats: [...f.querySelectorAll('[data-player]')].filter((row) => $('[type=checkbox]', row).checked).map((row) => ({
        player_id: row.dataset.player,
        ...Object.fromEntries([...row.querySelectorAll('[data-stat]')].map((i) => [i.dataset.stat, Number(i.value)])),
      })),
    }),
  },
  due: {
    path: 'dues', noun: 'đợt thu', find: (id) => data.dues.find((d) => d.id === id),
    body: (d) => {
      const members = data.duePlayers.filter((x) => x.due_id === d?.id);
      const players = data.players.filter((p) => p.active || members.some((x) => x.player_id === p.id));
      return h`${field('Tên đợt thu', 'title', d?.title, h`required maxlength="100" placeholder="Quỹ tháng 1"`)}
        <div class="two">${dateField(d?.date)}${moneyField(d?.amount)}</div>
        <fieldset><legend>Người phải đóng</legend>${players.map((p) => {
          const member = members.find((x) => x.player_id === p.id);
          return h`<label class="check"><input type="checkbox" name="member" value="${p.id}" ${!d || member ? 'checked' : ''} ${member?.paid ? 'disabled' : ''}>${label(p)}${member?.paid && ' (đã đóng)'}</label>`;
        })}</fieldset>`;
    },
    read: (f) => ({ title: f.title.value, date: f.date.value, amount: digits(f.amount.value), player_ids: [...f.querySelectorAll('[name=member]:checked')].map((i) => i.value) }),
  },
  transaction: {
    path: 'transactions', noun: 'khoản này', find: (id) => data.transactions.find((t) => t.id === id),
    body: (t) => h`<label>Loại<select name="kind">${option('out', 'Chi', t?.kind)}${option('in', 'Thu khác (tài trợ, thưởng…)', t?.kind)}</select></label>
      ${field('Nội dung', 'description', t?.description, h`required maxlength="200" placeholder="Tiền sân"`)}
      <div class="two">${dateField(t?.date)}${moneyField(t?.amount)}</div>`,
    read: (f) => ({ kind: f.kind.value, description: f.description.value, date: f.date.value, amount: digits(f.amount.value) }),
  },
  event: {
    path: 'events', noun: 'sự kiện', find: (id) => data.events.find((e) => e.id === id),
    body: (e) => h`${field('Tên sự kiện', 'title', e?.title, h`required maxlength="100" placeholder="Liên hoan cuối năm"`)}
      ${dateField(e?.date)}${field('Mô tả', 'description', e?.description, h`maxlength="500"`)}`,
    read: (f) => ({ title: f.title.value, date: f.date.value, description: f.description.value }),
    // Xoá từng ảnh trước; nếu đứt giữa chừng thì bấm xoá lại là chạy tiếp phần còn lại.
    removeFirst: async (id) => { for (const p of photosOf(id)) await api('DELETE', `photos/${p.id}`); },
  },
};

const dialog = $('#dialog');
const GOOGLE_LOGO = h`<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
function openDialog(title, body, submitText, onSubmit, onDelete) {
  dialog.innerHTML = render(h`<form><h2>${title}</h2>${body}<p class="error" role="alert" hidden></p>
    <div class="actions"><button class="primary">${submitText}</button><button type="button" data-act="close">Huỷ</button>
    ${onDelete && h`<button type="button" class="danger" data-delete>Xoá</button>`}</div></form>`);
  const form = $('form', dialog);
  const run = async (action) => {
    const buttons = form.querySelectorAll('.actions button');
    buttons.forEach((b) => { b.disabled = true; });
    $('.error', form).hidden = true;
    try {
      await action();
      dialog.close();
      await reload();
    } catch (e) {
      $('.error', form).textContent = e.message;
      $('.error', form).hidden = false;
      buttons.forEach((b) => { b.disabled = false; });
    }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); run(() => onSubmit(form)); });
  $('[data-delete]', form)?.addEventListener('click', () => run(onDelete));
  dialog.showModal();
}
function editItem(name, id) {
  const form = FORMS[name];
  const item = id && form.find(id);
  const path = `${form.path}/${id ?? crypto.randomUUID()}`;
  openDialog(`${item ? 'Sửa' : 'Thêm'} ${form.noun}`, form.body(item), 'Lưu',
    (f) => api('PUT', path, form.read(f)),
    item && (async () => {
      const photos = name === 'event' ? ` cùng ${photosOf(id).length} ảnh` : '';
      if (!confirm(`Xoá ${form.noun}${photos}? Không khôi phục lại được.`)) throw new Error('Chưa xoá.');
      await form.removeFirst?.(id);
      await api('DELETE', path);
    }));
}

// --- Thao tác ---
function freeSpot(p) {
  const line = START_Y[p.position];
  const spots = [line, line - 12, line - 24].flatMap((y) => [50, 24, 76].map((x) => ({ x, y })));
  const free = spots.find(({ x, y }) => !draft.some((s) => Math.abs(s.x - x) < 15 && Math.abs(s.y - y) < 12));
  return { player_id: p.id, ...(free ?? spots[0]) };
}
const ACTIONS = {
  auth: () => {
    if (!data.user) {
      openDialog('Đăng nhập', h`${data.googleLogin && h`<a class="google" href="/api/auth/google">${GOOGLE_LOGO}Đăng nhập bằng Google</a>
          <p class="muted">Lần đầu đăng nhập sẽ tự tạo tài khoản, sau đó chờ quản lý duyệt.</p><hr>`}
        ${field('Mật khẩu quản lý', 'password', '', h`type="password" autocomplete="current-password" required`)}`, 'Vào bằng mật khẩu',
      (f) => api('POST', 'login', { password: f.password.value }));
      return;
    }
    dialog.innerHTML = render(h`<form method="dialog"><h2>${data.user.name}</h2>
      <p class="muted">${data.user.email ? `${data.user.email}, ${ROLES[data.user.role].toLowerCase()}` : 'Đang dùng mật khẩu quản lý'}</p>
      ${data.admin && h`<div class="actions"><button type="button" data-act="go" data-hash="#thanh-vien">Thành viên${data.users.some((u) => u.role === 'pending') && ` (${data.users.filter((u) => u.role === 'pending').length} chờ duyệt)`}</button><button type="button" data-act="go" data-hash="#nhat-ky">Nhật ký đăng nhập</button></div>`}
      <div class="actions"><button type="button" class="danger-text" data-act="logout">Đăng xuất</button><button>Đóng</button></div></form>`);
    dialog.showModal();
  },
  logout: async () => {
    await api('POST', 'logout', {});
    dialog.close();
    await reload();
  },
  go: (el) => { dialog.close(); location.hash = el.dataset.hash; },
  approve: async (el) => {
    el.disabled = true;
    await api('PUT', `users/${el.dataset.id}`, { role: 'member' });
    await reload();
  },
  'delete-user': async (el) => {
    const user = data.users.find((u) => u.id === el.dataset.id);
    if (!confirm(`Xoá tài khoản ${user.email}? Người này vẫn có thể đăng nhập lại và chờ duyệt.`)) return;
    await api('DELETE', `users/${user.id}`);
    await reload();
  },
  close: () => dialog.close(),
  edit: (el) => editItem(el.dataset.form, el.dataset.id),
  'pick-photos': (el) => el.nextElementSibling.click(),
  'open-photo': (el) => openPhoto(el.dataset.id),
  'close-photo': () => viewer.close(),
  'delete-photo': async (el) => {
    if (!confirm('Xoá ảnh này? Không khôi phục lại được.')) return;
    await api('DELETE', `photos/${el.dataset.id}`);
    viewer.close();
    await reload();
  },
  sort: (el) => { sortBy = el.dataset.key; show(); },
  pay: async (el) => {
    el.disabled = true;
    await api('PUT', `dues/${el.dataset.due}/players/${el.dataset.id}`, { paid: el.dataset.paid === '0' });
    await reload();
  },
  'edit-lineup': () => { draft = data.lineup.map((s) => ({ ...s })); show(); },
  'cancel-lineup': () => { draft = null; show(); },
  'toggle-spot': (el) => {
    const { id } = el.dataset;
    draft = draft.some((s) => s.player_id === id) ? draft.filter((s) => s.player_id !== id) : [...draft, freeSpot(playerOf(id))];
    show();
  },
  'save-lineup': async () => {
    await api('PUT', 'lineup', draft);
    draft = null;
    await reload();
    toast('Đã lưu đội hình');
  },
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  try {
    await ACTIONS[el.dataset.act](el);
  } catch (error) {
    el.disabled = false;
    toast(error.message);
  }
});

// Kéo cầu thủ trên sân; dùng bàn phím thì bấm phím mũi tên.
function moveToken(token, x, y) {
  const spot = draft.find((s) => s.player_id === token.dataset.token);
  spot.x = Math.round(Math.min(94, Math.max(6, x)));
  spot.y = Math.round(Math.min(94, Math.max(5, y)));
  token.style.left = `${spot.x}%`;
  token.style.top = `${spot.y}%`;
}
$('#view').addEventListener('pointerdown', (e) => {
  const token = draft && e.target.closest('[data-token]');
  if (!token) return;
  const box = token.parentElement.getBoundingClientRect();
  const spot = draft.find((s) => s.player_id === token.dataset.token);
  const dx = e.clientX - (spot.x / 100) * box.width;
  const dy = e.clientY - (spot.y / 100) * box.height;
  token.setPointerCapture(e.pointerId);
  token.onpointermove = (m) => moveToken(token, ((m.clientX - dx) / box.width) * 100, ((m.clientY - dy) / box.height) * 100);
  token.onpointerup = token.onpointercancel = () => { token.onpointermove = null; };
});
$('#view').addEventListener('keydown', (e) => {
  const token = draft && e.target.closest('[data-token]');
  const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
  if (!token || !step) return;
  e.preventDefault();
  const spot = draft.find((s) => s.player_id === token.dataset.token);
  moveToken(token, spot.x + step[0], spot.y + step[1]);
});

$('#view').addEventListener('change', async (e) => {
  const { roleOf } = e.target.dataset;
  if (roleOf) {
    const user = data.users.find((u) => u.id === roleOf);
    if (e.target.value !== 'admin' || confirm(`Cho ${user.email} làm quản lý? Người này sẽ sửa, xoá được mọi dữ liệu và cấp quyền cho người khác.`)) {
      await api('PUT', `users/${roleOf}`, { role: e.target.value }).catch((error) => toast(error.message));
    }
    await reload();
    return;
  }
  if (e.target.type === 'file' && e.target.files.length) {
    uploadPhotos(e.target.dataset.event, [...e.target.files]).catch((error) => toast(error.message));
  }
});
$('#view').addEventListener('toggle', (e) => {
  if (e.target.open) openDues.add(e.target.dataset.due);
  else openDues.delete(e.target.dataset.due);
}, true);
dialog.addEventListener('input', (e) => {
  if ('money' in e.target.dataset) {
    const n = digits(e.target.value);
    e.target.value = n ? n.toLocaleString('vi-VN') : '';
  }
  // Nhập bàn, kiến tạo hoặc thẻ thì tự đánh dấu có ra sân; bỏ ra sân thì xoá số liệu.
  const row = e.target.closest('[data-player]');
  if (!row) return;
  if (e.target.dataset.stat && e.target.value) $('[type=checkbox]', row).checked = true;
  if (e.target.type === 'checkbox' && !e.target.checked) row.querySelectorAll('[data-stat]').forEach((i) => { i.value = ''; });
});
window.addEventListener('hashchange', () => { viewer.close(); if (data) show(); });

if (new URLSearchParams(location.search).get('login') === 'failed') {
  toast('Đăng nhập Google không thành công, hãy thử lại');
  history.replaceState(null, '', '/');
}
reload().catch((e) => { $('#view').innerHTML = render(h`<p class="card empty">${e.message}. Tải lại trang để thử lại.</p>`); });
