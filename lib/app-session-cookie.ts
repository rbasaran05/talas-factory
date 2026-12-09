export const LOGIN_COOKIE = '__Host-talas-login';
export const EMBED_LOGIN_COOKIE = '__Host-talas-embedded-login';

export function cookieToken(request: Request) {
  const cookies = request.headers.get('cookie')?.split(';').map(value => value.trim()) ?? [];
  for (const name of [LOGIN_COOKIE, EMBED_LOGIN_COOKIE]) {
    const token = cookies.find(value => value.startsWith(name + '='))?.slice(name.length + 1);
    if (token && /^[a-f0-9]{64}$/.test(token)) return token;
  }
  return '';
}

export function sessionCookieHeaders(token: string, base?: HeadersInit) {
  const headers = new Headers(base);
  const attributes = 'Path=/; Secure; HttpOnly; Max-Age=' + (token ? 8 * 60 * 60 : 0);
  headers.append('Set-Cookie', LOGIN_COOKIE + '=' + token + '; ' + attributes + '; SameSite=Strict');
  headers.append('Set-Cookie', EMBED_LOGIN_COOKIE + '=' + token + '; ' + attributes + '; SameSite=None; Partitioned');
  return headers;
}
