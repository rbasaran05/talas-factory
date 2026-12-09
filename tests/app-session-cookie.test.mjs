import assert from 'node:assert/strict';
import test from 'node:test';
import {LOGIN_COOKIE, EMBED_LOGIN_COOKIE, cookieToken, sessionCookieHeaders} from '../lib/app-session-cookie.ts';
const token = 'a'.repeat(64);
test('first-party and Sites preview each receive an HTTP-only secure session cookie', () => {
 const cookies = sessionCookieHeaders(token, {'Cache-Control':'private, no-store'}).getSetCookie();
 assert.equal(cookies.length, 2);
 assert.ok(cookies[0].startsWith(LOGIN_COOKIE + '=' + token + ';'));
 assert.match(cookies[0], /SameSite=Strict/);
 assert.ok(cookies[1].startsWith(EMBED_LOGIN_COOKIE + '=' + token + ';'));
 assert.match(cookies[1], /SameSite=None; Partitioned/);
 for (const cookie of cookies) assert.match(cookie, /Path=\/; Secure; HttpOnly; Max-Age=28800/);
});
test('uses either supported session cookie and expires both on sign-out', () => {
 for (const name of [LOGIN_COOKIE, EMBED_LOGIN_COOKIE]) {
  assert.equal(cookieToken(new Request('https://talas.example/', {headers:{Cookie:name + '=' + token}})), token);
 }
 assert.equal(cookieToken(new Request('https://talas.example/')), '');
 for (const cookie of sessionCookieHeaders('').getSetCookie()) assert.match(cookie, /Max-Age=0/);
});
