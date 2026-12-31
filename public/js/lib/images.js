// Thu nhỏ ảnh ngay trên máy người dùng. Vẽ lại qua canvas cũng bỏ luôn vị trí GPS trong ảnh gốc.
export const openImage = (file) => createImageBitmap(file).catch(() => { throw new Error('Trình duyệt không đọc được định dạng ảnh này'); });

export async function shrink(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', quality); });
}

// Ảnh vuông 480 px lấy từ giữa ảnh gốc, dùng làm ảnh đại diện.
export async function squareAvatar(file) {
  const bitmap = await openImage(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const square = await createImageBitmap(bitmap, Math.floor((bitmap.width - side) / 2), Math.floor((bitmap.height - side) / 2), side, side);
  return shrink(square, 480, 0.8);
}
