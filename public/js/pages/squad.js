import { api } from '../lib/api.js';
import { toast } from '../lib/dialog.js';
import { field, option } from '../lib/fields.js';
import { $, h } from '../lib/html.js';
import { can, data, label, playerOf, reload, show } from '../lib/store.js';

const POSITIONS = { '': 'Chưa rõ', GK: 'Thủ môn', DF: 'Hậu vệ', MF: 'Tiền vệ', FW: 'Tiền đạo' };
const START_Y = { '': 47, GK: 91, DF: 71, MF: 47, FW: 20 };
let draft = null; // đội hình đang sửa, chưa lưu

function squadView() {
  if (!can('lineup.edit')) draft = null;
  // Người trong bản nháp có thể vừa bị xoá hoặc cho nghỉ.
  draft &&= draft.filter((s) => playerOf(s.player_id)?.active);
  const spots = draft ?? data.lineup;
  const active = data.players.filter((p) => p.active);
  const resting = data.players.filter((p) => !p.active);
  return h`<div class="squad">
    ${can('lineup.view') && h`<section>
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
        : can('lineup.edit') && active.length > 0 && h`<div><button data-act="edit-lineup">Xếp đội hình</button></div>`}
    </section>`}
    ${can('players.view') && h`<section>
      <div class="head"><h2>Cầu thủ</h2>${can('players.edit') && h`<button class="primary" data-act="edit" data-form="player">Thêm cầu thủ</button>`}</div>
      ${data.players.length
        ? h`<div class="card scroll"><table>
          <tr><th class="r">STT</th><th class="r">Số áo</th><th>Tên</th><th>Vị trí</th>${can('players.phone') && h`<th>Điện thoại</th>`}${can('players.edit') && h`<th></th>`}</tr>
          ${[...active, ...resting].map((p, i) => h`<tr class="${!p.active && 'off'}">
            <td class="r">${i + 1}</td><td class="r"><span class="num">${p.number ?? '–'}</span></td>
            <td>${p.name}${!p.active && ' (đã nghỉ)'}</td><td class="nowrap">${POSITIONS[p.position]}</td>
            ${can('players.phone') && h`<td>${p.phone && h`<a href="tel:${p.phone}">${p.phone}</a>`}</td>`}
            ${can('players.edit') && h`<td class="r"><button class="link" data-act="edit" data-form="player" data-id="${p.id}">Sửa</button></td>`}
          </tr>`)}</table></div>`
        : h`<p class="card empty">Chưa có cầu thủ nào.${can('players.edit') ? ' Bấm "Thêm cầu thủ" để bắt đầu.' : ' Quản lý đăng nhập để thêm.'}</p>`}
    </section>`}
  </div>`;
}

function freeSpot(p) {
  const line = START_Y[p.position];
  const spots = [line, line - 12, line - 24].flatMap((y) => [50, 24, 76].map((x) => ({ x, y })));
  const free = spots.find(({ x, y }) => !draft.some((s) => Math.abs(s.x - x) < 15 && Math.abs(s.y - y) < 12));
  return { player_id: p.id, ...(free ?? spots[0]) };
}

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

export default {
  hash: '#doi-hinh',
  needs: ['players.view', 'lineup.view'],
  about: 'đội hình',
  view: squadView,
  forms: {
    player: {
      module: 'players', path: 'players', noun: 'cầu thủ', find: (id) => playerOf(id),
      body: (p) => h`${field('Tên', 'name', p?.name, h`required maxlength="60"`)}
        <div class="two">${field('Số áo', 'number', p?.number, h`type="number" min="0" max="99"`)}
          <label>Vị trí<select name="position">${Object.entries(POSITIONS).map(([k, v]) => option(k, v, p?.position))}</select></label></div>
        ${can('players.phone') && field('Điện thoại (chỉ người có quyền mới thấy)', 'phone', p?.phone, h`type="tel" maxlength="20"`)}
        ${p && h`<label>Trạng thái<select name="active">${option('1', 'Đang đá', String(p.active))}${option('0', 'Đã nghỉ', String(p.active))}</select></label>`}`,
      // Chỉ gửi số điện thoại khi ô đó được sửa, để không ghi đè số mà cầu thủ vừa tự đổi.
      read: (f) => ({ name: f.name.value, number: f.number.value === '' ? null : Number(f.number.value), position: f.position.value, phone: f.phone?.value === f.phone?.defaultValue ? undefined : f.phone.value, active: f.active?.value !== '0' }),
    },
  },
  actions: {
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
  },
};
