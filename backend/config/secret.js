// JWT secret (login token ko sign karne ki chaabi).
// 1) .env me JWT_SECRET ho to wahi use hota hai.
// 2) Khali ho to ek baar random chaabi banti hai aur DATABASE me save hoti hai (app_secrets table).
//    Isliye server restart / redeploy / do server chalne par bhi purane login valid rehte hain, koi logout nahi hota.
const crypto = require('crypto');

let value = process.env.JWT_SECRET ? String(process.env.JWT_SECRET) : '';
const secret = () => { if (!value) value = crypto.randomBytes(48).toString('hex'); return value; }; // db load hone se pehle ka temporary fallback

// db.init() isse pool dekar ek baar chalata hai
secret.load = async pool => {
  if (process.env.JWT_SECRET) return;
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS app_secrets (name VARCHAR(50) NOT NULL PRIMARY KEY, value VARCHAR(255) NOT NULL)');
    await pool.query('INSERT IGNORE INTO app_secrets (name, value) VALUES (?, ?)', ['jwt', crypto.randomBytes(48).toString('hex')]);
    const [[row]] = await pool.query('SELECT value FROM app_secrets WHERE name=?', ['jwt']);
    if (row && row.value) value = row.value;
  } catch (e) { console.error('JWT secret database me save nahi ho paya (login restart par ja sakte hain):', e.message); }
};

module.exports = secret;
