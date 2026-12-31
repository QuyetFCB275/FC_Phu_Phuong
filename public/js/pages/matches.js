import { dialog } from '../lib/dialog.js';
import { dateField, field } from '../lib/fields.js';
import { day } from '../lib/format.js';
import { $, h } from '../lib/html.js';
import { resultOf } from '../lib/stats.js';
import { can, data, label, playerOf } from '../lib/store.js';

function namesWith(stats, field) {
  return stats.filter((s) => s[field]).map((s) => playerOf(s.player_id).name + (s[field] > 1 ? ` ×${s[field]}` : '')).join(', ');
}
function matchesView() {
  return h`<section>
    <div class="head"><h2>Kết quả</h2>${can('matches.edit') && h`<button class="primary" data-act="edit" data-form="match">Thêm trận</button>`}</div>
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
          ${can('matches.edit') && h`<button class="link" data-act="edit" data-form="match" data-id="${m.id}">Sửa</button>`}
        </article>`;
      })}</div>`
      : h`<p class="card empty">Chưa có trận nào.</p>`}
  </section>`;
}

// Nhập bàn, kiến tạo hoặc thẻ thì tự đánh dấu có ra sân; bỏ ra sân thì xoá số liệu.
dialog.addEventListener('input', (e) => {
  const row = e.target.closest('[data-player]');
  if (!row) return;
  if (e.target.dataset.stat && e.target.value) $('[type=checkbox]', row).checked = true;
  if (e.target.type === 'checkbox' && !e.target.checked) row.querySelectorAll('[data-stat]').forEach((i) => { i.value = ''; });
});

export default {
  hash: '#ket-qua',
  needs: ['matches.view'],
  about: 'kết quả các trận',
  view: matchesView,
  forms: {
    match: {
      path: 'matches', module: 'matches', noun: 'trận', find: (id) => data.matches.find((m) => m.id === id),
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
  },
};
