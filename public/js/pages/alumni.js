// #alumni là danh sách sự kiện, #alumni/<id> là album của một sự kiện.
import { lockedView } from '../account.js';
import { api } from '../lib/api.js';
import { dialog, toast } from '../lib/dialog.js';
import { dateField, field } from '../lib/fields.js';
import { day } from '../lib/format.js';
import { $, h, render } from '../lib/html.js';
import { data, reload, show } from '../lib/store.js';

const photosOf = (eventId) => data.photos.filter((p) => p.event_id === eventId);
const photoUrl = (id, size) => `/api/photos/${id}/${size}`;
function alumniView(id) {
  if (!data.member) return lockedView('ảnh của đội');
  const event = data.events.find((e) => e.id === id);
  if (event) return albumView(event);
  return h`<section>
    <div class="head"><h2>Alumni</h2>${data.can.photos && h`<button class="primary" data-act="edit" data-form="event">Thêm sự kiện</button>`}</div>
    ${data.events.length
      ? h`<div class="albums">${data.events.map((e) => {
        const photos = photosOf(e.id);
        return h`<a class="card album" href="#alumni/${e.id}">
          <div class="cover">${photos.length ? h`<img src="${photoUrl(photos[0].id, 'thumb')}" alt="" loading="lazy">` : 'Chưa có ảnh'}</div>
          <div><h3>${e.title}</h3><p class="muted">${day(e.date)}, ${photos.length} ảnh</p></div></a>`;
      })}</div>`
      : h`<p class="card empty">Chưa có sự kiện nào.${data.can.photos && ' Thêm liên hoan, sinh nhật đội… rồi tải ảnh lên.'}</p>`}
  </section>`;
}
function albumView(e) {
  const photos = photosOf(e.id);
  return h`<section>
    <div><a href="#alumni">← Tất cả sự kiện</a></div>
    <div class="head"><div><h2>${e.title}</h2><p class="muted">${day(e.date)}, ${photos.length} ảnh</p></div>
      ${data.can.photos && h`<div class="actions"><button data-act="edit" data-form="event" data-id="${e.id}">Sửa sự kiện</button>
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
    ${data.can.photos && h`<button data-act="delete-photo" data-id="${id}">Xoá ảnh</button>`}<button data-act="close-photo">Đóng</button></div>`);
  if (!viewer.open) viewer.showModal();
}
viewer.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (step) $(`[data-step="${step}"]`, viewer).click();
});
window.addEventListener('hashchange', () => viewer.close());
$('#view').addEventListener('change', (e) => {
  if (e.target.type === 'file' && e.target.files.length) {
    uploadPhotos(e.target.dataset.event, [...e.target.files]).catch((error) => toast(error.message));
  }
});

export default {
  hash: '#alumni',
  view: alumniView,
  forms: {
    event: {
      path: 'events', noun: 'sự kiện', find: (id) => data.events.find((e) => e.id === id),
      body: (e) => h`${field('Tên sự kiện', 'title', e?.title, h`required maxlength="100" placeholder="Liên hoan cuối năm"`)}
        ${dateField(e?.date)}${field('Mô tả', 'description', e?.description, h`maxlength="500"`)}`,
      read: (f) => ({ title: f.title.value, date: f.date.value, description: f.description.value }),
      deleteNote: (id) => ` cùng ${photosOf(id).length} ảnh`,
      // Xoá từng ảnh trước; nếu đứt giữa chừng thì bấm xoá lại là chạy tiếp phần còn lại.
      removeFirst: async (id) => { for (const p of photosOf(id)) await api('DELETE', `photos/${p.id}`); },
    },
  },
  actions: {
    'pick-photos': (el) => el.nextElementSibling.click(),
    'open-photo': (el) => openPhoto(el.dataset.id),
    'close-photo': () => viewer.close(),
    'delete-photo': async (el) => {
      if (!confirm('Xoá ảnh này? Không khôi phục lại được.')) return;
      await api('DELETE', `photos/${el.dataset.id}`);
      viewer.close();
      await reload();
    },
  },
};
