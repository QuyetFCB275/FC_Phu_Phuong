// Kiểm tra dữ liệu gửi lên. Hàm nào cũng trả về giá trị đã sạch hoặc ném lỗi 400.
import { HttpError } from './http.js';

export function text(value, label, max, required = true) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (required && !s) throw new HttpError(400, `Thiếu ${label}`);
  if (s.length > max) throw new HttpError(400, `${label} dài quá ${max} ký tự`);
  return s;
}

export function int(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${label} phải là số từ ${min} đến ${max}`);
  }
  return value;
}

export function date(value) {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  if (!ok || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'Ngày không hợp lệ');
  }
  return value;
}

export function list(value, label) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} không hợp lệ`);
  return value;
}

export const money = (value) => int(value, 'Số tiền', 1, 1_000_000_000);
