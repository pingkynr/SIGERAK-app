'use strict';
/* SIGERAK server: API JSON + berkas web statis. Hanya butuh Node.js dan paket mysql2. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

function loadEnv() {
  const env = { ...process.env };
  try { for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && env[m[1]] === undefined) env[m[1]] = m[2]; } } catch (e) { }
  return env;
}

const taOf = t => { const d = new Date(t), y = d.getFullYear(); return d.getMonth() >= 6 ? y + '/' + (y + 1) : (y - 1) + '/' + y; };
const defCode = ta => 'KELAS-' + ta.slice(2, 4) + ta.slice(7, 9);
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const normKls = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ').slice(0, 20);
const USER_RE = /^[a-z0-9_.-]{2,24}$/, TA_RE = /^\d{4}\/\d{4}$/, CODE_RE = /^[A-Z0-9-]{4,16}$/;
const MODELS = ['ens', 'rf', 'svm'];

async function createApp(db, env) {
  const SECRET = env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
  if (!env.TOKEN_SECRET) console.warn('[peringatan] TOKEN_SECRET belum diisi: semua orang keluar otomatis setiap server dimulai ulang.');
  const q = (sql, p) => db.query(sql, p);

  /* ---- kata sandi & token ---- */
  const hashPw = pw => new Promise((res, rej) => { const salt = crypto.randomBytes(16); crypto.scrypt(pw, salt, 32, (e, k) => e ? rej(e) : res(salt.toString('hex') + ':' + k.toString('hex'))); });
  const checkPw = (pw, stored) => new Promise((res) => { const [s, h] = String(stored).split(':'); if (!s || !h) return res(false); crypto.scrypt(pw, Buffer.from(s, 'hex'), 32, (e, k) => res(!e && crypto.timingSafeEqual(k, Buffer.from(h, 'hex')))); });
  const b64 = b => Buffer.from(b).toString('base64url');
  // token: { u: pengguna, s: cakupan ('full' | 'setup' | 'ticket'), m: waktu verifikasi 2 langkah terakhir, exp }
  const sign = (u, o = {}) => { const p = { u, s: o.s || 'full', exp: Date.now() + (o.ttl || 7 * 864e5) }; if (o.m) p.m = o.m; const body = b64(JSON.stringify(p)); return body + '.' + crypto.createHmac('sha256', SECRET).update(body).digest('base64url'); };
  const verify = tok => { try { const [b, s] = String(tok).split('.'); const good = crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null; const p = JSON.parse(Buffer.from(b, 'base64url')); return p.exp > Date.now() ? p : null; } catch (e) { return null; } };

  /* ---- keamanan akun guru: 2FA (TOTP, RFC 6238), CAPTCHA, penguncian ---- */
  const REQ2FA = String(env.REQUIRE_2FA || 'true') !== 'false';      // guru wajib memakai 2FA
  const GURU_TTL = 12 * 36e5, MFA_WINDOW = 30 * 6e4;                // sesi guru 12 jam; rekaman butuh verifikasi 2FA ≤ 30 menit terakhir
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const b32enc = buf => { let bits = 0, v = 0, o = ''; for (const x of buf) { v = ((v << 8) | x) & 0xffff; bits += 8; while (bits >= 5) { o += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) o += B32[(v << (5 - bits)) & 31]; return o; };
  const b32dec = s => { let bits = 0, v = 0; const o = []; for (const c of String(s).toUpperCase().replace(/=+$/, '')) { const i = B32.indexOf(c); if (i < 0) continue; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o); };
  const hotp = (key, ctr) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(ctr)); const h = crypto.createHmac('sha1', key).update(b).digest(), o = h[19] & 15; return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0'); };
  // mengembalikan nomor langkah waktu yang cocok (toleransi ±1 langkah = ±30 detik), atau 0 bila salah / sudah dipakai
  const totpStep = (secretB32, code, lastStep) => {
    const key = b32dec(secretB32), now = Math.floor(Date.now() / 30000), want = Buffer.from(String(code));
    for (const d of [0, -1, 1]) { const st = now + d, got = Buffer.from(hotp(key, st)); if (want.length === got.length && crypto.timingSafeEqual(want, got) && st > lastStep) return st; }
    return 0;
  };
  const getSecretKey = async () => { let k = env.TOTP_KEY || env.TOKEN_SECRET; if (!k) { k = await getSet('sk', null); if (!k) { k = crypto.randomBytes(32).toString('hex'); await setSet('sk', k); } } return crypto.createHash('sha256').update('sigerak-totp|' + k).digest(); };
  let ENC_KEY = null;   // diisi setelah getSet/setSet tersedia (lihat bagian "pengaturan & kode")
  const encSecret = s => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv), ct = Buffer.concat([c.update(s, 'utf8'), c.final()]); return [iv, c.getAuthTag(), ct].map(x => x.toString('hex')).join(':'); };
  const decSecret = s => { try { const [iv, tag, ct] = String(s).split(':').map(x => Buffer.from(x, 'hex')), d = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv); d.setAuthTag(tag); return Buffer.concat([d.update(ct), d.final()]).toString('utf8'); } catch (e) { return null; } };
  const BK_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
  const newBackups = () => Array.from({ length: 8 }, () => { let s = ''; for (let i = 0; i < 10; i++) s += BK_CH[crypto.randomInt(BK_CH.length)]; return s.slice(0, 5) + '-' + s.slice(5); });
  const normBk = c => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const hashBk = (u, c) => crypto.createHash('sha256').update(u + '|' + normBk(c)).digest('hex');
  const audit = (u, action, ip, detail) => q('INSERT INTO audit_log (t, username, action, ip, detail) VALUES (?, ?, ?, ?, ?)', [Date.now(), u || '', action, ip || '', String(detail || '').slice(0, 200)]).catch(() => { });

  // penguncian sementara: 5 kali gagal dalam 10 menit → terkunci 10 menit
  const fails = new Map();
  const lockedFor = k => { const f = fails.get(k); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 60000) : 0; };
  const failed = k => { const now = Date.now(); let f = fails.get(k); if (!f || now - f.first > 600000 || (f.until && f.until <= now)) f = { n: 0, first: now, until: 0 }; f.n++; if (f.n >= 5) f.until = now + 600000; fails.set(k, f); if (fails.size > 5000) fails.clear(); };

  // CAPTCHA buatan sendiri (tanpa layanan luar): gambar SVG teks acak; jawabannya hanya ada di dalam token bertanda tangan, sekali pakai, berlaku 5 menit
  const CAP_CH = 'ACDEFGHJKLMNPRTUVWXY234679', capUsed = new Map(), capHits = new Map();
  const capSvg = ans => {
    const R = (a, b) => a + Math.random() * (b - a), cols = ['#1f4e79', '#7a1f5c', '#1b6b3a', '#8a4b08', '#2b2b2b'], pick = () => cols[Math.floor(Math.random() * cols.length)];
    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="190" height="64" viewBox="0 0 190 64"><rect width="190" height="64" fill="#f3f6f9"/>';
    for (let i = 0; i < 7; i++) s += `<path d="M${R(0, 40).toFixed(1)} ${R(5, 59).toFixed(1)} Q${R(60, 130).toFixed(1)} ${R(-10, 74).toFixed(1)} ${R(150, 190).toFixed(1)} ${R(5, 59).toFixed(1)}" stroke="${pick()}" stroke-width="${R(1, 2).toFixed(1)}" fill="none" opacity=".55"/>`;
    for (let i = 0; i < 30; i++) s += `<circle cx="${R(0, 190).toFixed(1)}" cy="${R(0, 64).toFixed(1)}" r="${R(.6, 1.6).toFixed(1)}" fill="${pick()}" opacity=".5"/>`;
    [...ans].forEach((ch, i) => { const x = 14 + i * 32 + R(-3, 3), y = 43 + R(-6, 6); s += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${R(-24, 24).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" font-family="Verdana,Arial,sans-serif" font-weight="700" font-size="${Math.round(R(32, 40))}" fill="${pick()}">${ch}</text>`; });
    for (let i = 0; i < 2; i++) s += `<path d="M0 ${R(20, 44).toFixed(1)} C50 ${R(5, 59).toFixed(1)} 120 ${R(5, 59).toFixed(1)} 190 ${R(20, 44).toFixed(1)}" stroke="${pick()}" stroke-width="2" fill="none" opacity=".7"/>`;
    return s + '</svg>';
  };
  const capSig = (n, exp, ans) => crypto.createHmac('sha256', SECRET).update('cap|' + n + '|' + exp + '|' + ans).digest('base64url');
  const makeCaptcha = () => { let ans = ''; for (let i = 0; i < 5; i++) ans += CAP_CH[crypto.randomInt(CAP_CH.length)]; const n = crypto.randomBytes(9).toString('base64url'), exp = Date.now() + 300000; return { id: b64(JSON.stringify({ n, exp, h: capSig(n, exp, ans) })), img: 'data:image/svg+xml;base64,' + Buffer.from(capSvg(ans)).toString('base64') }; };
  const captchaOk = c => {
    try {
      const p = JSON.parse(Buffer.from(String(c.id), 'base64url')), now = Date.now();
      if (!(p.exp > now) || capUsed.has(p.n)) return false;
      capUsed.set(p.n, p.exp); if (capUsed.size > 2000) { for (const [k, e] of capUsed) if (e < now) capUsed.delete(k); if (capUsed.size > 6000) capUsed.clear(); }
      const good = capSig(p.n, p.exp, String(c.ans || '').trim().toUpperCase());
      return typeof p.h === 'string' && p.h.length === good.length && crypto.timingSafeEqual(Buffer.from(p.h), Buffer.from(good));
    } catch (e) { return false; }
  };

  /* ---- pengaturan & kode ---- */
  const getSet = async (k, d) => { const r = (await q('SELECT v FROM settings WHERE k = ?', [k])).rows[0]; if (!r) return d; try { return JSON.parse(r.v); } catch (e) { return d; } };
  const setSet = async (k, v) => { const j = JSON.stringify(v); const u = await q('UPDATE settings SET v = ? WHERE k = ?', [j, k]); if (!u.affected) { const ex = (await q('SELECT 1 AS x FROM settings WHERE k = ?', [k])).rows[0]; if (!ex) await q('INSERT INTO settings (k, v) VALUES (?, ?)', [k, j]); } };
  ENC_KEY = await getSecretKey();
  const newCode = async () => { for (;;) { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CH[crypto.randomInt(CODE_CH.length)]; const c = 'KELAS-' + s; if (!(await q('SELECT 1 AS x FROM ta_codes WHERE code = ?', [c])).rows.length) return c; } };
  async function codeFor(ta) {
    const r = (await q('SELECT code FROM ta_codes WHERE ta = ?', [ta])).rows[0]; if (r) return r.code;
    let c = defCode(ta); if ((await q('SELECT 1 AS x FROM ta_codes WHERE code = ?', [c])).rows.length) c = await newCode();
    await q('INSERT INTO ta_codes (ta, code) VALUES (?, ?)', [ta, c]); return c;
  }
  const shapeUser = (u, enr) => ({ name: u.name, role: u.role, kls: u.kls, enr: enr || {} });
  async function userMap(onlyU) {
    const us = (onlyU ? await q('SELECT * FROM users WHERE username = ?', [onlyU]) : await q('SELECT * FROM users')).rows;
    const en = (onlyU ? await q('SELECT * FROM enrollments WHERE username = ?', [onlyU]) : await q('SELECT * FROM enrollments')).rows;
    const out = {}; for (const u of us) out[u.username] = shapeUser(u, {}); for (const e of en) if (out[e.username]) out[e.username].enr[e.ta] = e.kelas; return out;
  }
  const shapeLog = r => { let res = []; try { res = JSON.parse(r.results); } catch (e) { } return { u: r.username, t: Number(r.t), plan: r.plan, avg: r.avg_sim, stars: r.stars, n: r.n, dur: r.dur, res, rec: r.rec_id || undefined }; };

  /* ---- seed ---- */
  if (!(await q('SELECT 1 AS x FROM settings WHERE k = ?', ['tcode'])).rows.length) await setSet('tcode', env.TEACHER_CODE || 'SIGERAK-GURU');
  if (String(env.SEED_DEMO || 'true') !== 'false' && !(await q('SELECT 1 AS x FROM users')).rows.length) {
    const ta = taOf(Date.now());
    await q('INSERT INTO users (username, name, role, pass_hash, kls) VALUES (?, ?, ?, ?, ?)', ['guru', 'Bu Guru', 'guru', await hashPw('guru123'), '-']);
    await q('INSERT INTO users (username, name, role, pass_hash, kls) VALUES (?, ?, ?, ?, ?)', ['siswa', 'Siswa Contoh', 'siswa', await hashPw('siswa123'), '7A']);
    await codeFor(ta); await q('INSERT INTO enrollments (username, ta, kelas) VALUES (?, ?, ?)', ['siswa', ta, '7A']);
  }

  /* ---- utilitas HTTP ---- */
  class HttpErr extends Error { constructor(s, m, code) { super(m); this.status = s; this.code = code; } }
  const bad = (m) => new HttpErr(400, m), deny = (m) => new HttpErr(403, m || 'Tidak diizinkan.');
  const hits = new Map();
  const limited = (ip) => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 60000); a.push(now); hits.set(ip, a); if (hits.size > 5000) hits.clear(); return a.length > 20; };
  const readBody = (req, max = 6e6) => new Promise((res, rej) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { rej(new HttpErr(413, 'Data terlalu besar.')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { res(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch (e) { rej(bad('Format data tidak valid.')); } }); req.on('error', rej); });

  const readRaw = (req, max) => new Promise((res, rej) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { rej(new HttpErr(413, 'Video terlalu besar.')); req.destroy(); } else ch.push(c); }); req.on('end', () => res(Buffer.concat(ch))); req.on('error', rej); });
  const VMAX = 16e6, VPART = 262144;   // batas video 16 MB; disimpan per potongan 256 KB (aman untuk max_allowed_packet kecil)
  const delVideo = async id => { await q('DELETE FROM video_parts WHERE id = ?', [id]); await q('DELETE FROM videos WHERE id = ?', [id]); };
  const routes = [];
  const route = (method, pattern, auth, fn, raw) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn, raw });
  const guruOnly = u => { if (u.role !== 'guru') throw deny('Hanya untuk guru.'); };

  route('GET', '/api/health', false, async () => ({ ok: true }));

  route('POST', '/api/register', false, async ({ body, ip }) => {
    if (limited(ip)) throw new HttpErr(429, 'Terlalu banyak percobaan. Coba lagi sebentar lagi.');
    const username = String(body.username || '').trim().toLowerCase(), password = String(body.password || ''), name = String(body.name || '').trim().slice(0, 80), role = body.role === 'guru' ? 'guru' : 'siswa';
    if (!USER_RE.test(username)) throw bad('Nama pengguna 2–24 karakter: huruf, angka, titik, garis bawah.');
    if (password.length < 6 || password.length > 72) throw bad('Kata sandi minimal 6 karakter.');
    if (!name) throw bad('Isi nama lengkap.');
    if ((await q('SELECT 1 AS x FROM users WHERE username = ?', [username])).rows.length) throw new HttpErr(409, 'Nama pengguna sudah dipakai.');
    let kls = '-';
    if (role === 'siswa') { kls = normKls(body.kls); if (!kls) throw bad('Isi kelasmu, misalnya 7A.'); }
    else {
      if (!captchaOk(body.cap || {})) throw new HttpErr(400, 'CAPTCHA salah atau kedaluwarsa. Coba gambar yang baru.', 'CAPTCHA');
      if (String(body.tcode || '').trim() !== await getSet('tcode', 'SIGERAK-GURU')) { audit(username, 'guru_register_fail', ip, 'kode guru salah'); throw deny('Kode guru tidak cocok. Minta kode ke guru pengelola.'); }
    }
    await q('INSERT INTO users (username, name, role, pass_hash, kls) VALUES (?, ?, ?, ?, ?)', [username, name, role, await hashPw(password), kls]);
    if (role !== 'guru') return { ok: true, role };
    audit(username, 'guru_register', ip);
    // guru baru langsung diarahkan memasang 2FA (token terbatas: hanya bisa memanggil /api/2fa/*)
    return REQ2FA ? { ok: true, role, setup: true, token: sign(username, { s: 'setup', ttl: 30 * 6e4 }) } : { ok: true, role, token: sign(username, { ttl: GURU_TTL }) };
  });

  route('GET', '/api/captcha', false, async ({ ip }) => {
    const now = Date.now(), a = (capHits.get(ip) || []).filter(t => now - t < 60000); a.push(now); capHits.set(ip, a); if (capHits.size > 5000) capHits.clear();
    if (a.length > 40) throw new HttpErr(429, 'Terlalu banyak permintaan gambar. Tunggu sebentar.');
    return makeCaptcha();
  });

  route('POST', '/api/login', false, async ({ body, ip }) => {
    if (limited(ip)) throw new HttpErr(429, 'Terlalu banyak percobaan. Coba lagi sebentar lagi.');
    const username = String(body.username || '').trim().toLowerCase(), password = String(body.password || '');
    const u = (await q('SELECT * FROM users WHERE username = ?', [username])).rows[0];
    const isGuru = body.role === 'guru' || (!!u && u.role === 'guru'), generic = () => new HttpErr(401, 'Nama pengguna atau kata sandi salah.');
    if (isGuru) {   // akun guru: CAPTCHA wajib sebelum kata sandi diperiksa + penguncian sementara
      const wait = lockedFor('pw:' + username); if (wait) throw new HttpErr(429, 'Akun dikunci sementara karena terlalu banyak percobaan gagal. Coba lagi ' + wait + ' menit lagi.', 'LOCKED');
      if (!body.cap) { if (body.role !== 'guru') throw generic(); throw new HttpErr(400, 'Isi CAPTCHA terlebih dahulu.', 'CAPTCHA'); }
      if (!captchaOk(body.cap)) throw new HttpErr(400, 'CAPTCHA salah atau kedaluwarsa. Coba gambar yang baru.', 'CAPTCHA');
    }
    if (!u || !(await checkPw(password, u.pass_hash))) { if (isGuru) { failed('pw:' + username); audit(username, 'guru_login_fail', ip); } throw generic(); }
    if (body.role && body.role !== u.role) throw new HttpErr(401, 'Akun ini terdaftar sebagai ' + u.role + '. Pilih peran yang sesuai.');
    if (u.role === 'guru') {
      if (u.totp_on) return { need2fa: true, ticket: sign(username, { s: 'ticket', ttl: 5 * 6e4 }) };   // langkah 2: kode Authenticator
      audit(username, 'guru_login_pw', ip, REQ2FA ? 'belum 2FA, diarahkan memasang' : '');
      return REQ2FA ? { setup: true, token: sign(username, { s: 'setup', ttl: 30 * 6e4 }) } : { token: sign(username, { ttl: GURU_TTL }) };
    }
    if (u.role === 'siswa') {
      const kode = String(body.kode || '').trim().toUpperCase(), ta = taOf(Date.now());
      if (!kode) throw new HttpErr(401, 'Isi kode siswa dari gurumu.');
      if (kode !== await codeFor(ta)) throw new HttpErr(401, 'Kode siswa tidak cocok atau sudah diganti. Tanya gurumu kode terbaru.');
      if (!(await q('SELECT 1 AS x FROM enrollments WHERE username = ? AND ta = ?', [username, ta])).rows.length) await q('INSERT INTO enrollments (username, ta, kelas) VALUES (?, ?, ?)', [username, ta, u.kls || '-']);
    }
    return { token: sign(username) };
  });

  /* ---- 2FA guru ---- */
  // memeriksa kode 6 digit Authenticator ATAU salah satu kode cadangan (sekali pakai). true bila sah.
  async function secondFactor(username, code) {
    const u = (await q('SELECT * FROM users WHERE username = ?', [username])).rows[0]; if (!u) return false;
    const c = String(code || '').replace(/\s+/g, '');
    if (/^\d{6}$/.test(c)) {
      const sec = u.totp_secret && decSecret(u.totp_secret); if (!sec) return false;
      const st = totpStep(sec, c, Number(u.totp_last) || 0); if (!st) return false;
      return (await q('UPDATE users SET totp_last = ? WHERE username = ? AND totp_last < ?', [st, username, st])).affected === 1;   // cegah kode dipakai ulang
    }
    let list = []; try { list = JSON.parse(u.backup_codes || '[]'); } catch (e) { }
    const h = hashBk(username, c), i = normBk(c).length === 10 ? list.indexOf(h) : -1; if (i < 0) return false;
    const next = JSON.stringify(list.filter((_, k) => k !== i));
    return (await q('UPDATE users SET backup_codes = ? WHERE username = ? AND backup_codes = ?', [next, username, u.backup_codes])).affected === 1;
  }
  const lockCheck = k => { const w = lockedFor(k); if (w) throw new HttpErr(429, 'Terlalu banyak kode salah. Coba lagi ' + w + ' menit lagi.', 'LOCKED'); };

  route('POST', '/api/login/2fa', false, async ({ body, ip }) => {
    if (limited(ip)) throw new HttpErr(429, 'Terlalu banyak percobaan. Coba lagi sebentar lagi.');
    const p = verify(body.ticket); if (!p || p.s !== 'ticket') throw new HttpErr(401, 'Waktu verifikasi habis. Masuk lagi dari awal.', 'TICKET');
    const u = (await q('SELECT username, role, totp_on FROM users WHERE username = ?', [p.u])).rows[0]; if (!u || u.role !== 'guru' || !u.totp_on) throw new HttpErr(401, 'Waktu verifikasi habis. Masuk lagi dari awal.', 'TICKET');
    lockCheck('2fa:' + u.username);
    if (!(await secondFactor(u.username, body.code))) { failed('2fa:' + u.username); audit(u.username, 'guru_2fa_fail', ip); throw new HttpErr(401, 'Kode salah atau sudah dipakai. Coba kode terbaru dari aplikasi Authenticator.'); }
    fails.delete('2fa:' + u.username); fails.delete('pw:' + u.username); audit(u.username, 'guru_login', ip);
    return { token: sign(u.username, { ttl: GURU_TTL, m: Date.now() }) };
  });

  route('GET', '/api/2fa/status', true, async ({ user }) => {
    guruOnly(user); let n = 0; try { n = JSON.parse((await q('SELECT backup_codes FROM users WHERE username = ?', [user.username])).rows[0].backup_codes || '[]').length; } catch (e) { }
    return { on: !!user.totp_on, required: REQ2FA, backupLeft: n };
  });
  // langkah 1 pemasangan: buat rahasia baru (belum aktif sampai kode pertama dibenarkan)
  route('POST', '/api/2fa/setup', 'any', async ({ user }) => {
    guruOnly(user); if (user.totp_on) throw new HttpErr(409, '2FA sudah aktif.');
    const secret = b32enc(crypto.randomBytes(20));
    await q('UPDATE users SET totp_secret = ?, totp_last = 0 WHERE username = ?', [encSecret(secret), user.username]);
    const uri = 'otpauth://totp/SIGERAK:' + encodeURIComponent(user.username) + '?secret=' + secret + '&issuer=SIGERAK&algorithm=SHA1&digits=6&period=30';
    return { secret, uri };
  });
  // langkah 2: buktikan aplikasi sudah terpasang dengan satu kode, lalu 2FA aktif + kode cadangan dibuat
  route('POST', '/api/2fa/enable', 'any', async ({ user, body, ip }) => {
    guruOnly(user); if (user.totp_on) throw new HttpErr(409, '2FA sudah aktif.'); lockCheck('2fa:' + user.username);
    const row = (await q('SELECT totp_secret FROM users WHERE username = ?', [user.username])).rows[0], sec = row && row.totp_secret && decSecret(row.totp_secret);
    if (!sec) throw bad('Mulai pemasangan dulu.');
    const st = totpStep(sec, String(body.code || '').replace(/\s+/g, ''), 0);
    if (!st) { failed('2fa:' + user.username); throw new HttpErr(401, 'Kode salah. Pastikan jam ponsel akurat, lalu coba kode terbaru.'); }
    const codes = newBackups();
    await q('UPDATE users SET totp_on = 1, totp_last = ?, backup_codes = ? WHERE username = ?', [st, JSON.stringify(codes.map(c => hashBk(user.username, c))), user.username]);
    audit(user.username, '2fa_enabled', ip);
    return { backup: codes, token: sign(user.username, { ttl: GURU_TTL, m: Date.now() }) };
  });
  // verifikasi ulang (rekaman butuh 2FA ≤ 30 menit terakhir)
  route('POST', '/api/2fa/stepup', true, async ({ user, body, ip }) => {
    guruOnly(user); lockCheck('2fa:' + user.username);
    if (!(await secondFactor(user.username, body.code))) { failed('2fa:' + user.username); audit(user.username, 'stepup_fail', ip); throw new HttpErr(401, 'Kode salah atau sudah dipakai.'); }
    fails.delete('2fa:' + user.username); audit(user.username, 'stepup', ip);
    return { token: sign(user.username, { ttl: GURU_TTL, m: Date.now() }) };
  });
  const needPwAnd2fa = async (user, body, ip) => {
    guruOnly(user); lockCheck('2fa:' + user.username);
    const u = (await q('SELECT pass_hash FROM users WHERE username = ?', [user.username])).rows[0];
    if (!(await checkPw(String(body.password || ''), u.pass_hash)) || !(await secondFactor(user.username, body.code))) { failed('2fa:' + user.username); audit(user.username, '2fa_manage_fail', ip); throw new HttpErr(401, 'Kata sandi atau kode salah.'); }
  };
  route('POST', '/api/2fa/backup', true, async ({ user, body, ip }) => {
    await needPwAnd2fa(user, body, ip); const codes = newBackups();
    await q('UPDATE users SET backup_codes = ? WHERE username = ?', [JSON.stringify(codes.map(c => hashBk(user.username, c))), user.username]); audit(user.username, '2fa_backup_new', ip);
    return { backup: codes };
  });
  route('POST', '/api/2fa/disable', true, async ({ user, body, ip }) => {
    if (REQ2FA) throw deny('2FA wajib untuk akun guru, tidak bisa dimatikan.');
    await needPwAnd2fa(user, body, ip);
    await q('UPDATE users SET totp_on = 0, totp_secret = NULL, backup_codes = NULL WHERE username = ?', [user.username]); audit(user.username, '2fa_disabled', ip);
    return { ok: true };
  });

  route('GET', '/api/bootstrap', true, async ({ user }) => {
    const guru = user.role === 'guru', out = { me: { u: user.username, role: user.role }, settings: { enabled: await getSet('enabled', null), model: await getSet('model', 'ens') } };
    out.users = await userMap(guru ? null : user.username);
    const rows = guru ? (await q('SELECT * FROM session_logs ORDER BY t DESC LIMIT 4000')).rows.reverse() : (await q('SELECT * FROM session_logs WHERE username = ? ORDER BY t DESC LIMIT 500', [user.username])).rows.reverse();
    out.logs = rows.map(shapeLog);
    if (guru) {
      const tas = new Set([taOf(Date.now())]); rows.forEach(r => tas.add(taOf(Number(r.t)))); Object.values(out.users).forEach(u => Object.keys(u.enr).forEach(t => tas.add(t)));
      out.tacodes = {}; for (const t of tas) out.tacodes[t] = await codeFor(t);
      out.tcode = await getSet('tcode', 'SIGERAK-GURU');
    }
    return out;
  });

  route('POST', '/api/students', true, async ({ user, body }) => {
    guruOnly(user);
    const username = String(body.username || '').trim().toLowerCase(), ta = String(body.ta || ''), kls = normKls(body.kls), name = String(body.name || '').trim().slice(0, 80), pw = String(body.password || '');
    if (!TA_RE.test(ta)) throw bad('Tahun ajaran tidak valid.'); if (!kls) throw bad('Isi kelas siswa, misalnya 7A.'); if (!USER_RE.test(username)) throw bad('Nama pengguna 2–24 karakter: huruf, angka, titik, garis bawah.');
    const ex = (await q('SELECT * FROM users WHERE username = ?', [username])).rows[0];
    if (ex) {
      if (ex.role !== 'siswa') throw new HttpErr(409, 'Nama pengguna ini dipakai akun guru.');
      if ((await q('SELECT 1 AS x FROM enrollments WHERE username = ? AND ta = ?', [username, ta])).rows.length) throw new HttpErr(409, 'Siswa dengan nama pengguna ini sudah terdaftar di tahun ajaran ' + ta + '.');
      await q('INSERT INTO enrollments (username, ta, kelas) VALUES (?, ?, ?)', [username, ta, kls]); await q('UPDATE users SET kls = ? WHERE username = ?', [kls, username]);
      return { existing: true, name: ex.name };
    }
    if (!name) throw bad('Isi nama siswa.'); if (pw.length < 6 || pw.length > 72) throw bad('Kata sandi minimal 6 karakter.');
    await q('INSERT INTO users (username, name, role, pass_hash, kls) VALUES (?, ?, ?, ?, ?)', [username, name, 'siswa', await hashPw(pw), kls]);
    await q('INSERT INTO enrollments (username, ta, kelas) VALUES (?, ?, ?)', [username, ta, kls]);
    return { existing: false };
  });

  route('POST', '/api/enroll', true, async ({ user, body }) => {
    guruOnly(user); const username = String(body.username || ''), ta = String(body.ta || ''), kls = normKls(body.kls);
    if (!TA_RE.test(ta) || !kls) throw bad('Data tidak lengkap.');
    const u = (await q('SELECT role FROM users WHERE username = ?', [username])).rows[0]; if (!u || u.role !== 'siswa') throw new HttpErr(404, 'Siswa tidak ditemukan.');
    if (!(await q('SELECT 1 AS x FROM enrollments WHERE username = ? AND ta = ?', [username, ta])).rows.length) await q('INSERT INTO enrollments (username, ta, kelas) VALUES (?, ?, ?)', [username, ta, kls]); else await q('UPDATE enrollments SET kelas = ? WHERE username = ? AND ta = ?', [kls, username, ta]);
    await q('UPDATE users SET kls = ? WHERE username = ?', [kls, username]); return { ok: true };
  });
  route('DELETE', '/api/enroll/:username/:ta', true, async ({ user, params }) => { guruOnly(user); await q('DELETE FROM enrollments WHERE username = ? AND ta = ?', [decodeURIComponent(params.username), decodeURIComponent(params.ta)]); return { ok: true }; });
  route('DELETE', '/api/users/:username', true, async ({ user, params }) => {
    guruOnly(user); const u = decodeURIComponent(params.username), r = (await q('SELECT role FROM users WHERE username = ?', [u])).rows[0];
    if (!r) throw new HttpErr(404, 'Akun tidak ditemukan.'); if (r.role !== 'siswa') throw deny('Akun guru tidak bisa dihapus dari sini.');
    // hapus berurutan agar tetap bersih walau FK cascade tidak aktif
    for (const v of (await q('SELECT id FROM videos WHERE username = ?', [u])).rows) await delVideo(v.id);
    for (const t of ['recordings', 'session_logs', 'enrollments']) await q('DELETE FROM ' + t + ' WHERE username = ?', [u]);
    await q('DELETE FROM users WHERE username = ?', [u]); return { ok: true };
  });

  route('PUT', '/api/tacode', true, async ({ user, body }) => {
    guruOnly(user); const ta = String(body.ta || ''); if (!TA_RE.test(ta)) throw bad('Tahun ajaran tidak valid.');
    let code = body.code == null ? null : String(body.code).trim().toUpperCase();
    if (code == null) code = await newCode();
    else { if (!CODE_RE.test(code)) throw bad('Kode 4–16 karakter: huruf, angka, atau tanda hubung.'); const o = (await q('SELECT ta FROM ta_codes WHERE code = ?', [code])).rows[0]; if (o && o.ta !== ta) throw new HttpErr(409, 'Kode ini sudah dipakai tahun ajaran lain. Tiap tahun ajaran harus punya kode berbeda.'); }
    const u = await q('UPDATE ta_codes SET code = ? WHERE ta = ?', [code, ta]); if (!u.affected && !(await q('SELECT 1 AS x FROM ta_codes WHERE ta = ?', [ta])).rows.length) await q('INSERT INTO ta_codes (ta, code) VALUES (?, ?)', [ta, code]);
    return { code };
  });

  route('PUT', '/api/settings', true, async ({ user, body }) => {
    guruOnly(user);
    if ('enabled' in body) { const e = body.enabled; if (e !== null && !(Array.isArray(e) && e.length && e.length <= 40 && e.every(x => typeof x === 'string' && x.length <= 30))) throw bad('Daftar gerakan tidak valid.'); await setSet('enabled', e); }
    if ('model' in body) { if (!MODELS.includes(body.model)) throw bad('Model tidak dikenal.'); await setSet('model', body.model); }
    return { ok: true };
  });

  route('POST', '/api/logs', true, async ({ user, body }) => {
    const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0))), res = Array.isArray(body.res) ? body.res.slice(0, 40).map(r => ({ id: String(r.id).slice(0, 30), sim: num(r.sim, 0, 100) })) : [];
    const rec = body.rec ? String(body.rec).slice(0, 24) : null;
    const r = await q('INSERT INTO session_logs (username, t, plan, avg_sim, stars, n, dur, results, rec_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [user.username, Date.now(), String(body.plan || 'tunggal').slice(0, 30), num(body.avg, 0, 100), num(body.stars, 0, 3), num(body.n, 0, 40), num(body.dur, 0, 86400), JSON.stringify(res), rec]);
    return { id: r.insertId };
  });

  route('POST', '/api/recordings', true, async ({ user, body }) => {
    if (user.role !== 'siswa') throw deny('Rekaman hanya dari sesi siswa.');
    const id = String(body.id || '').replace(/[^\w]/g, '').slice(0, 24), n = Number(body.n);
    const arrs = { J: 26, T: 1, E: 1, V: 1, C: 1 };
    if (!id || !Number.isInteger(n) || n < 1 || n > 2400) throw bad('Rekaman tidak valid.');
    for (const k in arrs) if (!Array.isArray(body[k]) || body[k].length !== n * arrs[k] || !body[k].every(x => Number.isFinite(x))) throw bad('Rekaman tidak valid.');
    const P = body.P === undefined ? undefined : body.P;   // opsional: posisi & ukuran tubuh di bingkai video (untuk menempel stickman di atas video)
    if (P !== undefined && (!Array.isArray(P) || P.length !== n * 3 || !P.every(x => Number.isFinite(x)))) throw bad('Rekaman tidak valid.');
    const blob = zlib.gzipSync(Buffer.from(JSON.stringify({ n, J: body.J, T: body.T, E: body.E, V: body.V, C: body.C, P })));
    await q('INSERT INTO recordings (id, username, t, n, data) VALUES (?, ?, ?, ?, ?)', [id, user.username, Date.now(), n, blob]);
    const old = (await q('SELECT id FROM recordings WHERE username = ? ORDER BY t DESC LIMIT 1000 OFFSET 40', [user.username])).rows;   // simpan 40 terbaru per siswa
    for (const o of old) { await delVideo(o.id); await q('DELETE FROM recordings WHERE id = ?', [o.id]); await q('UPDATE session_logs SET rec_id = NULL WHERE rec_id = ?', [o.id]); }
    return { ok: true };
  });
  // Privasi anak: rekaman HANYA bisa dibuka guru yang sudah lolos 2FA dalam 30 menit terakhir ('mfa'). Siswa (termasuk pemilik rekaman) ditolak. Setiap akses dicatat.
  route('GET', '/api/recordings/:id', 'mfa', async ({ user, params, ip }) => {
    guruOnly(user);
    const r = (await q('SELECT username, data FROM recordings WHERE id = ?', [params.id])).rows[0]; if (!r) throw new HttpErr(404, 'Rekaman tidak ditemukan.');
    audit(user.username, 'rec_view', ip, params.id + ' (siswa ' + r.username + ')');
    return { raw: zlib.gunzipSync(Buffer.from(r.data)).toString('utf8') };
  });

  // Video kamera siswa. Siswa hanya bisa MENGUNGGAH; yang bisa MENONTON hanya guru yang lolos 2FA (≤ 30 menit), setiap tontonan dicatat.
  route('POST', '/api/videos/:id', true, async ({ user, params, body, ctype }) => {
    if (user.role !== 'siswa') throw deny('Video hanya dari sesi siswa.');
    const id = String(params.id).replace(/[^\w]/g, '').slice(0, 24), type = String(ctype || '').split(';')[0].trim().toLowerCase();
    if (!id || !/^video\/(webm|mp4)$/.test(type) || !Buffer.isBuffer(body) || body.length < 1000 || body.length > VMAX) throw bad('Video tidak valid.');
    if ((await q('SELECT 1 AS x FROM videos WHERE id = ?', [id])).rows.length) throw new HttpErr(409, 'Video sudah ada.');
    await q('INSERT INTO videos (id, username, t, mime, size) VALUES (?, ?, ?, ?, ?)', [id, user.username, Date.now(), type, body.length]);
    for (let o = 0, s = 0; o < body.length; o += VPART, s++) await q('INSERT INTO video_parts (id, seq, data) VALUES (?, ?, ?)', [id, s, body.subarray(o, o + VPART)]);
    for (const o of (await q('SELECT id FROM videos WHERE username = ? ORDER BY t DESC LIMIT 1000 OFFSET 40', [user.username])).rows) await delVideo(o.id);   // simpan 40 terbaru per siswa
    return { ok: true };
  }, true);
  route('GET', '/api/videos/:id', 'mfa', async ({ user, params, ip }) => {
    guruOnly(user);
    const id = String(params.id).replace(/[^\w]/g, '').slice(0, 24), v = (await q('SELECT username, mime FROM videos WHERE id = ?', [id])).rows[0];
    if (!v) throw new HttpErr(404, 'Video tidak ada.');
    const parts = (await q('SELECT data FROM video_parts WHERE id = ? ORDER BY seq', [id])).rows;
    audit(user.username, 'video_view', ip, id + ' (siswa ' + v.username + ')');
    return { bin: Buffer.concat(parts.map(p => Buffer.from(p.data))), type: v.mime };
  });

  /* ---- penyaji ---- */
  const WEB = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8' };
  const corsOk = o => !!o && (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || (env.CORS_ORIGIN || '').split(',').map(s => s.trim()).includes(o));
  async function handler(req, res) {
    const ip = req.socket.remoteAddress || '', url = new URL(req.url, 'http://x'), p = url.pathname, origin = req.headers.origin;
    const send = (code, obj, headers = {}) => { const s = typeof obj === 'string' ? obj : JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...headers }); res.end(s); };
    if (corsOk(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS'); }
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    try {
      if (p.startsWith('/api/')) {
        for (const r of routes) {
          if (r.method !== req.method) continue; const m = p.match(r.re); if (!m) continue;
          let user = null;
          if (r.auth) {
            const tk = verify((req.headers.authorization || '').replace(/^Bearer /, '')); if (!tk) throw new HttpErr(401, 'Sesi berakhir. Silakan masuk lagi.');
            user = (await q('SELECT username, name, role, totp_on FROM users WHERE username = ?', [tk.u])).rows[0]; if (!user) throw new HttpErr(401, 'Akun tidak ditemukan.');
            const sc = tk.s || 'full';
            if (sc === 'ticket') throw new HttpErr(401, 'Sesi berakhir. Silakan masuk lagi.');
            // token "setup" (guru yang belum selesai memasang 2FA) hanya boleh dipakai di rute pemasangan 2FA
            if (r.auth !== 'any') {
              if (sc !== 'full') throw new HttpErr(403, 'Selesaikan pemasangan verifikasi 2 langkah dulu.', 'SETUP_2FA');
              if (user.role === 'guru') {
                if (REQ2FA && !user.totp_on) throw new HttpErr(403, 'Akun guru wajib memasang verifikasi 2 langkah.', 'SETUP_2FA');
                if (r.auth === 'mfa' && user.totp_on && !(tk.m && Date.now() - tk.m < MFA_WINDOW)) throw new HttpErr(403, 'Masukkan kode verifikasi 2 langkah untuk membuka rekaman.', 'MFA_REQUIRED');
              }
            } else if (user.role !== 'guru') throw deny('Hanya untuk guru.');
          }
          const body = r.raw ? await readRaw(req, VMAX) : (req.method === 'GET' || req.method === 'DELETE' ? {} : await readBody(req));
          const out = await r.fn({ user, body, params: { ...m.groups }, ip, ctype: req.headers['content-type'] });
          if (out && out.bin) { res.writeHead(200, { 'Content-Type': out.type, 'Content-Length': out.bin.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); return res.end(out.bin); }
          if (out && out.raw !== undefined) return send(200, out.raw);
          return send(200, out);
        }
        throw new HttpErr(404, 'Tidak ditemukan.');
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpErr(405, 'Metode tidak didukung.');
      const rel = p === '/' ? '/index.html' : decodeURIComponent(p), file = path.resolve(WEB, '.' + rel), top = path.relative(WEB, file).split(path.sep)[0];
      if (!file.startsWith(WEB + path.sep) || !(['index.html', 'README.md', 'css', 'js'].includes(top))) { res.writeHead(404); return res.end('Tidak ditemukan'); }
      fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end('Tidak ditemukan'); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d); });
    } catch (e) {
      if (e instanceof HttpErr) return send(e.status, { error: e.message, code: e.code });
      console.error(e); send(500, { error: 'Terjadi kesalahan di server.' });
    }
  }
  return http.createServer(handler);
}

module.exports = { createApp, loadEnv };

if (require.main === module) {
  (async () => {
    const env = loadEnv();
    let db; try { db = await require('./db-mysql')(env); } catch (e) { console.error('\nGagal terhubung ke MySQL:', e.message, '\nPeriksa DB_HOST, DB_USER, DB_PASSWORD di server/.env dan pastikan MySQL sudah berjalan.\n'); process.exit(1); }
    const srv = await createApp(db, env), port = +(env.PORT || 3000);
    srv.listen(port, () => console.log('SIGERAK berjalan di http://localhost:' + port));
  })();
}
