export async function api(method, path, body) {
  const res = await fetch(`/api/${path}`, { method, body: body instanceof FormData ? body : body && JSON.stringify(body) }).catch(() => {
    throw new Error('Không kết nối được máy chủ');
  });
  const result = await res.json().catch(() => ({ error: 'Máy chủ trả lời không hợp lệ' }));
  if (!res.ok || result.error) throw new Error(result.error ?? 'Có lỗi xảy ra');
  return result;
}
