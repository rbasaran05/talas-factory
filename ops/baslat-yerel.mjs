import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { get } from 'node:https';
import { createServer } from 'node:net';
import bcrypt from 'bcryptjs';

const lan = process.argv.includes('--lan');
const ip = '192.168.1.104';
const bindHost = '127.0.0.1';
const port = 3000;
const root = resolve(process.env.LOCALAPPDATA || homedir(), 'TalasYerel');
const database = resolve(root, 'talas.sqlite');
const initial = resolve(root, 'ilk-kurulum.json');
const caddyStorage = resolve(root, 'caddy');
const cert = resolve(caddyStorage, 'pki/authorities/local/root.crt');
const children = [];
const url = lan ? 'https://' + ip : 'http://localhost:' + port;
let stopping = false;
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
const delay = (ms) => new Promise(r => setTimeout(r, ms));
function stop() {
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
}
function launch(program, args, env) {
  const child = spawn(program, args, { env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
  children.push(child);
  child.once('error', e => { console.error(e.message); process.exitCode = 1; stop(); });
  child.once('exit', () => { if (!stopping) { console.error('Sunuculardan biri durdu.'); process.exitCode = 1; stop(); } });
  return child;
}
async function waitFor(check, failure) {
  for (let i = 0; i < 60 && !stopping; i++) {
    try { if (await check()) return; } catch {}
    await delay(250);
  }
  throw Error(failure);
}
function secureCheck() {
  if (!existsSync(cert)) return false;
  return new Promise(resolve => {
    const req = get(url + '/api/workspace/auth', { ca: readFileSync(cert), timeout: 1200 }, res => {
      res.resume(); resolve(res.statusCode === 200);
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => resolve(false));
  });
}
function freePort(host, port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(Error(host + ':' + port + ' kullanılıyor. Önce eski TALAŞ penceresini veya bu portu kullanan uygulamayı kapat.')));
    probe.listen(port, host, () => probe.close(resolve));
  });
}
function authLocal() {
  return fetch('http://' + bindHost + ':' + port + '/api/workspace/auth', {signal: AbortSignal.timeout(1200)})
    .then(r => r.ok ? r.json() : null).then(x => typeof x?.loginRequired === 'boolean');
}

try {
  if (lan && process.platform !== 'win32') throw Error('Ağ modu Windows içindir.');
  if (lan && !Object.values(networkInterfaces()).flat().some(a => a?.address === ip))
    throw Error(ip + ' bu bilgisayarda bulunamadı.');
  await freePort(bindHost, port);
  if (lan) await freePort(ip, 443);
  mkdirSync(root, { recursive: true });
  if (!existsSync(initial)) {
    if (existsSync(database)) throw Error('Mevcut veritabanı var ancak ilk-kurulum.json eksik. Yeni kurulum bunun üzerine yazmaz.');
    const password = randomBytes(18).toString('base64url');
    const users = [];
    for (const seed of ['admin', 'operator-01', 'planner-01', 'viewer-01'])
      users.push({ seed, username: seed, hash: await bcrypt.hash(seed === 'admin' ? password : randomBytes(24).toString('base64url'), 12) });
    writeFileSync(initial, JSON.stringify({ owner: 'talas-yerel-' + randomUUID(), users }), { flag: 'wx', mode: 0o600 });
    console.log('\nİLK GİRİŞ: admin\nTek seferlik parola: ' + password + '\nBu parolayı not et; TALAŞ ilk girişte değiştirmeni isteyecek. Sohbete gönderme.\n');
  }
  const { owner, users } = JSON.parse(readFileSync(initial, 'utf8'));
  if (typeof owner !== 'string' || !owner.startsWith('talas-yerel-') || !Array.isArray(users) || users.length !== 4)
    throw Error('Yerel hesap yapılandırması geçersiz.');
  Object.assign(process.env, {
    TALAS_RUNTIME: 'node', TALAS_OWNER_ID: owner, TALAS_INITIAL_USERS: JSON.stringify(users),
    TALAS_DB_FILE: database, TALAS_FILES_DIR: resolve(root, 'files'),
    TALAS_BACKUP_DIR: resolve(root, 'backup'), VINEXT_TRUST_PROXY: lan ? '1' : '0',
    TALAS_CADDY_STORAGE: caddyStorage.replaceAll('\\', '/')
  });
  if (!lan) delete process.env.VINEXT_TRUST_PROXY;
  const { bindings } = await import('../lib/platform/node-runtime.ts');
  bindings().DB.close();
  launch(process.execPath, ['node_modules/vinext/dist/cli.js', 'start', '--hostname', bindHost, '--port', String(port)], process.env);
  await waitFor(authLocal, 'TALAŞ yerel sunucusu açılmadı. 3000 numaralı portu başka bir uygulamanın kullanmadığını kontrol et.');
  if (lan) {
    const { TALAS_INITIAL_USERS, TALAS_OWNER_ID, ...proxyEnv } = process.env;
    launch('caddy.exe', ['run', '--config', 'ops/Caddyfile', '--adapter', 'caddyfile'], proxyEnv);
    await waitFor(secureCheck, 'HTTPS açılamadı. 443 numaralı portu ve yukarıdaki Caddy hata mesajını kontrol et.');
    const consentFile = resolve(root, 'windows-sertifika-onayi');
    if (!existsSync(consentFile)) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      let answer;
      try { answer = await rl.question('Bu bilgisayarda TALAŞ yerel HTTPS sertifikasına güvenilsin mi? [E/H] '); }
      finally { rl.close(); }
      if (answer.trim().toLowerCase() === 'e') {
        const r = spawnSync('certutil.exe', ['-user','-addstore','Root',cert], { stdio: 'inherit', env: proxyEnv });
        if (r.status !== 0) throw Error('Windows yerel sertifikayı güven deposuna ekleyemedi.');
        writeFileSync(consentFile, 'onaylandı\n', { mode: 0o600 });
      } else {
        console.log('Tarayıcı güveni eklenmedi. Sertifika uyarısını geçip parola girme; gerektiğinde yeniden başlat.');
      }
    }
  }
  console.log('\nTALAŞ hazır: ' + url + '\nBu pencere açık kaldığı sürece sunucu çalışır. Kapatmak için Ctrl+C.\n');
  if (!stopping) await Promise.race(children.map(child =>
    child.exitCode !== null || child.signalCode !== null
      ? Promise.resolve()
      : new Promise(resolve => child.once('exit', resolve))
  ));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally { stop(); }
