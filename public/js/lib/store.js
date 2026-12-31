// Dữ liệu dùng chung cho mọi trang. Sau khi ghi gì thì gọi reload() để tải và vẽ lại.
import { api } from './api.js';
import { PERMISSIONS } from './permissions.js';

export let data;
let draw;
export const onDraw = (callback) => { draw = callback; };
export const show = () => draw();
export async function reload() {
  data = await api('GET', 'data');
  for (const user of data.users) user.roles = JSON.parse(user.roles);
  for (const role of data.roles) role.permissions = JSON.parse(role.permissions);
  show();
}

export const can = (permission) => data.permissions.includes(permission);
// Chỉ trao, sửa hay bỏ được vai trò khi chính mình có đủ quyền của vai trò đó. Server cũng chặn như vậy.
export const canGrant = (role) => (role.id === 'admin' ? PERMISSIONS : role.permissions).every(can);

export const playerOf = (id) => data.players.find((p) => p.id === id);
export const label = (p) => (p.number == null ? p.name : `${p.number}. ${p.name}`);
