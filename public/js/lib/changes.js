// Đọc và so sánh lịch sử thay đổi. Không đụng tới trang web nên test được bằng node.
import { day } from './format.js';
import { permissionLabel } from './permissions.js';

const GROUP_SECONDS = 600;
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);

function show(v) {
  if (isEmpty(v)) return 'trống';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'number') return v.toLocaleString('vi-VN');
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? day(v) : v;
}

// Phần tử của a không có trong b. Hai người trùng tên thì tính là hai.
function minus(a, b) {
  const rest = [...b];
  return a.filter((x) => {
    const i = rest.indexOf(x);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
}

function compare(label, from, to) {
  if (Array.isArray(from) && Array.isArray(to)) {
    const parts = [['thêm', minus(to, from)], ['bớt', minus(from, to)]].filter(([, names]) => names.length);
    return parts.length ? `${label}: ${parts.map(([word, names]) => `${word} ${names.join(', ')}`).join('; ')}` : null;
  }
  return from === to || (isEmpty(from) && isEmpty(to)) ? null : `${label}: ${show(from)} → ${show(to)}`;
}

// Trả về { action, title, lines } để hiện một thay đổi. before, after là null khi mục không tồn tại.
export function describe({ before, after, phone_changed: phoneChanged }, latest = after ?? before) {
  const [name, ...labels] = Object.keys(latest);
  const title = Array.isArray(latest[name]) ? '' : show(latest[name]);
  if (before && after) {
    // Dòng cũ có thể có trường mà dòng mới không còn, và ngược lại.
    const all = Object.keys({ ...before, ...after });
    const lines = all.map((label) => compare(label, before[label], after[label])).filter(Boolean);
    if (phoneChanged) lines.push('Đã đổi số điện thoại');
    return { action: 'Sửa', title, lines: lines.length ? lines : ['Đã đổi lại như cũ'] };
  }
  const lines = labels.filter((label) => !isEmpty(latest[label])).map((label) => `${label}: ${show(latest[label])}`);
  return { action: after ? 'Thêm' : before ? 'Xoá' : 'Thêm rồi xoá', title, lines };
}

// Quyền của vai trò được lưu dạng "fund.edit", đổi sang tiếng Việt khi hiện.
const parse = (json) => JSON.parse(json, (key, v) => (key === 'Quyền' && Array.isArray(v) ? v.map(permissionLabel) : v));

// Gộp các dòng liền nhau của cùng một người, cùng một mục, trong 10 phút. rows xếp mới nhất trước.
export function groupChanges(rows) {
  const groups = [];
  for (const row of rows) {
    const before = parse(row.before);
    const after = parse(row.after);
    const last = groups.at(-1);
    if (last && last.email === row.email && last.what === row.what && last.item_id === row.item_id && last.at - row.at <= GROUP_SECONDS) {
      last.before = before;
      last.phone_changed ||= row.phone_changed;
    } else {
      groups.push({ ...row, before, after, latest: after ?? before });
    }
  }
  return groups.map((g) => ({ ...g, ...describe(g, g.latest) }));
}
