'use strict';
/* Reset 2FA seorang guru yang kehilangan ponsel DAN kode cadangan. Dijalankan oleh pengelola di server:
     node reset-2fa.js namapengguna
   Saat guru itu masuk lagi, ia diminta memasang 2FA baru. */
const { loadEnv } = require('./server');
(async () => {
  const u = String(process.argv[2] || '').trim().toLowerCase();
  if (!u) { console.log('Pemakaian: node reset-2fa.js <nama pengguna guru>'); process.exit(1); }
  const db = await require('./db-mysql')(loadEnv());
  const r = await db.query("UPDATE users SET totp_on = 0, totp_secret = NULL, totp_last = 0, backup_codes = NULL WHERE username = ? AND role = 'guru'", [u]);
  console.log(r.affected ? '2FA untuk "' + u + '" direset. Guru wajib memasang ulang saat masuk.' : 'Akun guru "' + u + '" tidak ditemukan.');
  await db.query("INSERT INTO audit_log (t, username, action, ip, detail) VALUES (?, ?, 'reset_2fa', 'cli', '')", [Date.now(), u]);
  await db.close(); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
