export const vnd = (n) => `${n.toLocaleString('vi-VN')} đ`;
export const day = (iso) => iso.split('-').reverse().join('/');
export const today = () => new Date().toLocaleDateString('sv-SE');
export const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
export const digits = (s) => Number(s.replace(/\D/g, ''));
export const when = (seconds) => (seconds ? new Date(seconds * 1000).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : 'Chưa');
