export const $ = (selector, root = document) => root.querySelector(selector);

// Mọi giá trị chèn vào h`` đều được escape, trừ kết quả của h`` khác.
class Html {
  constructor(value) { this.value = value; }
}
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function render(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(render).join('');
  return v instanceof Html ? v.value : String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}
export const h = (strings, ...values) => new Html(String.raw({ raw: strings }, ...values.map(render)));
