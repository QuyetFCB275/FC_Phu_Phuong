// Nhận và trả file ảnh. Trình duyệt đã thu nhỏ và đổi sang JPEG trước khi gửi.
import { HttpError } from './http.js';

export async function readForm(request) {
  const form = await request.formData().catch(() => null);
  if (!form) throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  return form;
}

export async function readJpeg(form, name, maxBytes) {
  const file = form.get(name);
  if (!(file instanceof Blob)) throw new HttpError(400, 'Thiếu ảnh');
  if (file.size > maxBytes) throw new HttpError(413, 'Ảnh quá lớn');
  const bytes = await file.arrayBuffer();
  const [a, b, c] = new Uint8Array(bytes);
  if (a !== 0xff || b !== 0xd8 || c !== 0xff) throw new HttpError(400, 'Ảnh phải là JPEG');
  return bytes;
}

// Mỗi ảnh có mã riêng và không bao giờ đổi nội dung, nên trình duyệt được giữ lại lâu dài.
export async function sendPhoto(env, key) {
  const photo = await env.PHOTOS.get(key, 'stream');
  if (!photo) throw new HttpError(404, 'Không tìm thấy ảnh');
  return new Response(photo, {
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
