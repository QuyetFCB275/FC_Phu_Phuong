const bytes = (s) => new TextEncoder().encode(s);
const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
export const now = () => Math.floor(Date.now() / 1000);

const hmacKey = (secret) =>
  crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function sign(secret, message) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), bytes(message));
  return toHex(sig);
}

export async function verify(secret, message, hex) {
  const sig = new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
  return crypto.subtle.verify('HMAC', await hmacKey(secret), sig, bytes(message));
}

export const hashToken = async (token) => toHex(await crypto.subtle.digest('SHA-256', bytes(token)));
