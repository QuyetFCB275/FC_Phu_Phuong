// Danh sách module và quyền, dùng chung cho cả server và giao diện. Quyền viết dạng "<module>.<việc>".
const VIEW = { view: 'Xem' };
const CRUD = { ...VIEW, edit: 'Thêm, sửa', delete: 'Xoá' };
// group: nhóm để hiện trên màn hình phân quyền.
export const MODULES = [
  { id: 'players', group: 'Đội bóng', name: 'Cầu thủ', actions: { ...CRUD, phone: 'Xem số điện thoại' } },
  { id: 'lineup', group: 'Đội bóng', name: 'Đội hình', actions: { ...VIEW, edit: 'Xếp đội hình' } },
  { id: 'matches', group: 'Đội bóng', name: 'Kết quả', actions: CRUD },
  { id: 'stats', group: 'Đội bóng', name: 'Thống kê', actions: VIEW },
  { id: 'fund', group: 'Đội bóng', name: 'Quỹ', actions: CRUD },
  { id: 'alumni', group: 'Đội bóng', name: 'Alumni', actions: CRUD },
  { id: 'members', group: 'Quản lý truy cập', name: 'User hệ thống', actions: { ...VIEW, edit: 'Duyệt, gán vai trò', delete: 'Xoá' } },
  { id: 'roles', group: 'Quản lý truy cập', name: 'Phân quyền', actions: CRUD },
  { id: 'logins', group: 'Quản lý truy cập', name: 'Nhật ký đăng nhập', actions: VIEW },
  { id: 'history', group: 'Quản lý truy cập', name: 'Lịch sử thay đổi', actions: VIEW },
];
export const PERMISSIONS = MODULES.flatMap((m) => Object.keys(m.actions).map((action) => `${m.id}.${action}`));

// Vai trò Khách áp dụng cho mọi người mở web, nên chỉ được cấp quyền xem của những module này.
export const GUEST_PERMISSIONS = ['players.view', 'lineup.view', 'matches.view', 'stats.view', 'fund.view', 'alumni.view'];

// Làm được việc gì ở một module thì cũng phải xem được module đó. Nút Xoá nằm trong biểu mẫu sửa,
// nên được xoá thì cũng được sửa. Kết quả xếp theo thứ tự của PERMISSIONS.
export function withView(permissions) {
  const all = new Set(permissions.flatMap((p) => [p, `${p.split('.')[0]}.view`, p.replace('.delete', '.edit')]));
  return PERMISSIONS.filter((p) => all.has(p));
}

export function permissionLabel(permission) {
  const [id, action] = permission.split('.');
  const found = MODULES.find((m) => m.id === id);
  return found?.actions[action] ? `${found.name} (${found.actions[action].toLowerCase()})` : permission;
}
