'use strict';
// Adaptor MySQL/MariaDB. Antarmuka: query(sql, params) -> { rows, insertId, affected }
const fs = require('fs'), path = require('path');
module.exports = async function connect(env) {
  const mysql = require('mysql2/promise');
  const base = { host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 3306), user: env.DB_USER || 'root', password: env.DB_PASSWORD || '', multipleStatements: true, charset: 'utf8mb4' };
  const name = env.DB_NAME || 'sigerak';
  const boot = await mysql.createConnection(base);
  await boot.query('CREATE DATABASE IF NOT EXISTS `' + name.replace(/[^\w]/g, '') + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  await boot.end();
  const pool = mysql.createPool({ ...base, database: name, multipleStatements: false, connectionLimit: 10 });
  // buat tabel bila belum ada
  const ddl = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8').split(/;\s*\n/).map(s => s.replace(/^\s*--.*$/gm, '').trim()).filter(s => /^CREATE TABLE/i.test(s));
  for (const s of ddl) await pool.query(s);
  return {
    kind: 'mysql',
    async query(sql, params = []) {
      const [r] = await pool.query(sql, params);
      if (Array.isArray(r)) return { rows: r, insertId: 0, affected: 0 };
      return { rows: [], insertId: r.insertId, affected: r.affectedRows };
    },
    async close() { await pool.end(); }
  };
};
