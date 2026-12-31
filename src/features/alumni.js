// Sự kiện và album ảnh. File ảnh nằm trong KV (PHOTOS), khoá "<id>/full" và "<id>/thumb".
// Trình duyệt đã thu nhỏ và đổi sang JPEG trước khi gửi.
import { crud } from '../lib/crud.js';
import { record } from '../lib/history.js';
import { HttpError } from '../lib/http.js';
import { date, text } from '../lib/validate.js';

const PHOTO_MAX_BYTES = { full: 2_000_000, thumb: 200_000 };

const EVENT = {
  what: 'sự kiện',
  snapshot: `SELECT json_object('Tên sự kiện', title, 'Ngày', date, 'Mô tả', description,
    'Số ảnh', (SELECT COUNT(*) FROM photos WHERE event_id = ?1)) FROM events WHERE id = ?1`,
};

function saveEvent(db, id, b) {
  return [
    db.prepare(
      `INSERT INTO events (id, date, title, description) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (id) DO UPDATE SET date = ?2, title = ?3, description = ?4`,
    ).bind(id, date(b.date), text(b.title, 'tên sự kiện', 100), text(b.description, 'mô tả', 500, false)),
  ];
}

async function readPhoto({ env, params: { id, size } }) {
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

async function savePhoto({ request, env, params }) {
  const id = text(params.id, 'id', 36);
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
  // Kiểm tra trước khi ghi KV, nếu không ảnh cũ sẽ bị ghi đè.
  if (await env.DB.prepare('SELECT 1 FROM photos WHERE id = ?').bind(id).first()) {
    throw new HttpError(409, 'Ảnh này đã được tải lên rồi. Tải lại trang để xem.');
  }
  await Promise.all(Object.entries(files).map(([size, file]) => env.PHOTOS.put(`${id}/${size}`, file)));
  await env.DB.prepare('INSERT INTO photos (id, event_id) VALUES (?, ?)').bind(id, eventId).run();
}

async function deletePhoto(ctx) {
  const { env, db, params: { id } } = ctx;
  const photo = await db.prepare('SELECT event_id FROM photos WHERE id = ?').bind(id).first();
  await Promise.all(Object.keys(PHOTO_MAX_BYTES).map((size) => env.PHOTOS.delete(`${id}/${size}`)));
  const remove = db.prepare('DELETE FROM photos WHERE id = ?').bind(id);
  // Lịch sử ghi vào sự kiện: số ảnh giảm đi. Việc tải ảnh lên thì không ghi.
  await db.batch(record(ctx, { ...EVENT, id: photo?.event_id ?? null }, [remove]));
}

export default {
  read: ({ db, can }) => ({
    events: can('alumni.view') && db.prepare('SELECT * FROM events ORDER BY date DESC, rowid DESC'),
    photos: can('alumni.view') && db.prepare('SELECT * FROM photos ORDER BY rowid'),
  }),
  routes: [
    ...crud('events', { module: 'alumni', save: saveEvent, ...EVENT, conflict: 'Sự kiện vẫn còn ảnh nên chưa xoá được. Tải lại trang rồi thử lại.' }),
    ['GET', 'photos/:id/:size', 'alumni.view', readPhoto],
    ['PUT', 'photos/:id', 'alumni.edit', savePhoto],
    ['DELETE', 'photos/:id', 'alumni.delete', deletePhoto],
  ],
};
