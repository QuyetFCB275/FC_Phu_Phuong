export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function readCookie(request, name) {
  const cookies = (request.headers.get('Cookie') ?? '').split('; ');
  return cookies.find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}

export function cookie(request, name, value, maxAge, sameSite = 'Strict') {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`;
}

export function redirect(location, ...cookies) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

export const clientIp = (request) => request.headers.get('CF-Connecting-IP') ?? 'local';

export async function readJson(request) {
  const body = await request.json().catch(() => null);
  if (body === null || typeof body !== 'object') throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  return body;
}
