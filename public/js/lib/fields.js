import { dialog } from './dialog.js';
import { digits, today } from './format.js';
import { h } from './html.js';

export const field = (title, name, value, attrs = '') => h`<label>${title}<input name="${name}" value="${value}" ${attrs}></label>`;
export const moneyField = (value) => field('Số tiền (đ)', 'amount', value ? value.toLocaleString('vi-VN') : '', h`inputmode="numeric" data-money required`);
export const dateField = (value) => field('Ngày', 'date', value ?? today(), h`type="date" required`);
export const option = (value, title, current) => h`<option value="${value}" ${value === current ? 'selected' : ''}>${title}</option>`;

// Tự thêm dấu chấm hàng nghìn khi gõ số tiền.
dialog.addEventListener('input', (e) => {
  if ('money' in e.target.dataset) {
    const n = digits(e.target.value);
    e.target.value = n ? n.toLocaleString('vi-VN') : '';
  }
});
