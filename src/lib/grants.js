import { PERMISSIONS } from '../../public/js/lib/permissions.js';
import { HttpError } from './http.js';

// Quyền thật của một dòng trong bảng roles. Vai trò Quản lý luôn có mọi quyền.
// Bỏ qua quyền không còn tồn tại, nếu không thì chẳng ai sửa hay xoá được vai trò đó.
export function permissionsOf(role) {
  if (role.id === 'admin') return PERMISSIONS;
  const granted = JSON.parse(role.permissions);
  return PERMISSIONS.filter((p) => granted.includes(p));
}

// Chặn leo quyền: không ai được trao, sửa hay thu hồi quyền mà chính mình không có.
export function requireAll({ can }, permissions) {
  if (!permissions.every(can)) throw new HttpError(403, 'Bạn không thể trao, sửa hay thu hồi quyền mà chính bạn không có.');
}
