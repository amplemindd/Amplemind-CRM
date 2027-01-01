const crypto = require('crypto');

let value = process.env.JWT_SECRET ? String(process.env.JWT_SECRET) : '';
const secret = () => { if (!value) value = crypto.randomBytes(48).toString('hex'); return value; };

secret.load = async pool => {
  if (process.env.JWT_SECRET) return;
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS app_secrets (name VARCHAR(50) NOT NULL PRIMARY KEY, value VARCHAR(255) NOT NULL)');
    await pool.query('INSERT IGNORE INTO app_secrets (name, value) VALUES (?, ?)', ['jwt', crypto.randomBytes(48).toString('hex')]);
    const [[row]] = await pool.query('SELECT value FROM app_secrets WHERE name=?', ['jwt']);
    if (row && row.value) value = row.value;
  } catch (e) { console.error('Could not save the JWT secret to the database (logins may be lost on restart):', e.message); }
};

module.exports = secret;
