// Dữ liệu dùng chung cho mọi trang. Sau khi ghi gì thì gọi reload() để tải và vẽ lại.
import { api } from './api.js';

export let data;
let draw;
export const onDraw = (callback) => { draw = callback; };
export const show = () => draw();
export async function reload() {
  data = await api('GET', 'data');
  show();
}

export const playerOf = (id) => data.players.find((p) => p.id === id);
export const label = (p) => (p.number == null ? p.name : `${p.number}. ${p.name}`);
