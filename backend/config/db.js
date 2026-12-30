const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { AsyncLocalStorage } = require('async_hooks');
const SCHEMA = require('./schema');
const INDUSTRIES = require('./industries');
const secret = require('./secret');
const { DB_HOST = 'localhost', DB_USER = 'root', DB_PASSWORD = '', DB_NAME = 'amplemind_crm', TZ_OFFSET = '+05:30',
        ADMIN_USER, ADMIN_PASS, ADMIN_NAME } = process.env;
const TYPE = { s: 'VARCHAR(255)', t: 'TEXT', l: 'LONGTEXT', n: 'DECIMAL(12,2)', i: 'INT', d: 'DATE', dt: 'DATETIME' };

// ---------- Multi CRM (har CRM ke tables ka alag prefix, ek hi database me) ----------
// Main (purana) CRM: prefix ''   |   Naya CRM #5: prefix 't5_'  (t5_customers, t5_tasks ...)
// Request ke andar kaunsa CRM chal raha hai wo AsyncLocalStorage me rehta hai, isliye routes me kuch badalna nahi padta.
const als = new AsyncLocalStorage();
const MAIN = { id: 0, prefix: '', name: 'Main', active: 1, industry: 'general' };
const TABLES = [...Object.keys(SCHEMA), 'admins'].sort((a, b) => b.length - a.length);
const RE = new RegExp(String.raw`\b(FROM|JOIN|INTO|UPDATE|TABLE(?:\s+IF\s+NOT\s+EXISTS)?)(\s+)(` + '`?' + String.raw`)(` + TABLES.join('|') + String.raw`)(?![A-Za-z0-9_])\3`, 'gi');
const rewrite = (sql, prefix) => {
  if (!prefix) return sql;
  if (sql && typeof sql === 'object' && typeof sql.sql === 'string') return { ...sql, sql: rewrite(sql.sql, prefix) };
  if (typeof sql !== 'string') return sql;
  return sql.replace(RE, (m, kw, sp, bt, name) => `${kw}${sp}${bt}${prefix}${name}${bt}`);
};
const curPrefix = () => (als.getStore() || MAIN).prefix;

// db.now / db.today: query me seedha NOW() / CURDATE() likhne ke liye (INSERT/UPDATE ... SET ? me chalta hai)
const db = { pool: null, raw: null, now: { toSqlString: () => 'NOW()' }, today: { toSqlString: () => 'CURDATE()' } };

// next_due (YYYY-MM-DD) me n din jod kar naya date (aaj ya purani date se, jo bhi baad ki ho)
db.addDays = (from, n) => {
  const base = from && new Date(from) > new Date() ? new Date(from) : new Date();
  base.setDate(base.getDate() + Number(n));
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
};

// ---------- CRM (tenant) registry ----------
db.MAIN = MAIN;
db.runAs = (tenant, fn) => als.run(tenant || MAIN, fn);          // fn us CRM ke data par chalega
db.currentTenant = () => als.getStore() || MAIN;
let cache = { at: 0, list: [] };
db.tenants = async (force) => {                                    // sab active CRM (main + naye), 15 sec cache
  if (!force && Date.now() - cache.at < 15000) return cache.list;
  const [rows] = await db.raw.query('SELECT id,name,prefix,admin_user,industry,active,created_at FROM crm_tenants WHERE active=1 ORDER BY id');
  cache = { at: Date.now(), list: [MAIN, ...rows] };
  return cache.list;
};
db.tenantById = async id => (Number(id) ? (await db.tenants()).find(t => t.id === Number(id)) : MAIN) || null;
db.dropCache = () => { cache.at = 0; };

// Ek CRM ke tables banao / purane me naye columns jodo
const setupTables = async prefix => {
  const q = (s, p) => db.raw.query(s, p);
  for (const [t, cols] of Object.entries(SCHEMA)) {
    const name = prefix + t;
    const defs = Object.entries(cols).map(([k, v]) => `\`${k}\` ${TYPE[v]} NULL`).join(',');
    await q(`CREATE TABLE IF NOT EXISTS \`${name}\` (id INT AUTO_INCREMENT PRIMARY KEY, ${defs}, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
    const [have] = await q('SELECT COLUMN_NAME AS c FROM information_schema.columns WHERE table_schema=? AND table_name=?', [DB_NAME, name]);
    const names = new Set(have.map(x => x.c));
    for (const [k, v] of Object.entries(cols)) {
      if (!names.has(k)) await q(`ALTER TABLE \`${name}\` ADD COLUMN \`${k}\` ${TYPE[v]} NULL`);
    }
  }
  // Ek employee ka ek din me ek hi attendance record
  try { await q(`ALTER TABLE \`${prefix}attendance\` ADD UNIQUE KEY uq_emp_day (employee_id, att_date)`); } catch (e) { /* already hai */ }

  // Purane data ko naye "employee id" system se jodo (naam match karke)
  await q(`UPDATE \`${prefix}tasks\` t JOIN \`${prefix}employees\` e ON e.name=t.employee SET t.employee_id=e.id WHERE t.employee_id IS NULL AND t.employee IS NOT NULL`);
  await q(`UPDATE \`${prefix}customers\` c JOIN \`${prefix}employees\` e ON e.name=c.assigned_to SET c.assigned_id=e.id WHERE c.assigned_id IS NULL AND c.assigned_to IS NOT NULL`);

  // Admin accounts
  await q(`CREATE TABLE IF NOT EXISTS \`${prefix}admins\` (id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NULL, password_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
  // Admin profile (photo, email, phone): purane database me bhi khud add ho jate hain
  for (const [k, v] of Object.entries({ email: 'VARCHAR(255)', phone: 'VARCHAR(50)', photo: 'LONGTEXT' })) {
    const [have] = await q('SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name=? AND column_name=?', [DB_NAME, prefix + 'admins', k]);
    if (!have.length) await q(`ALTER TABLE \`${prefix}admins\` ADD COLUMN \`${k}\` ${v} NULL`);
  }
};

// Industry ke hisaab se Products page ke items bharo (General ho to purane sample products)
const seedIndustryItems = async (prefix, industry) => {
  const items = INDUSTRIES.seedItems(industry);
  if (!items.length) return seedProducts(prefix);
  for (const x of items) await db.raw.query(`INSERT INTO \`${prefix}products\` (name,category,status) VALUES (?,?,?)`, [x.name, x.category, x.status]);
};

// Courses / Products page me wo sab dikhao jo hona chahiye:
//   - defaults:true  -> is business ke standard items (jo pehle se nahi hain wahi jodta hai, purane ko haath nahi lagata)
//   - hamesha        -> forms ke dropdown me jo course / item saved hain wo bhi (taaki dropdown aur Courses page same rahein)
const syncItems = async (prefix, industry, { defaults = true } = {}) => {
  const q = (sql, p) => db.raw.query(sql, p);
  const [have] = await q(`SELECT name FROM \`${prefix}products\``);
  const names = new Set(have.map(x => String(x.name).toLowerCase()));
  const cat = INDUSTRIES.get(industry).item[1];
  const want = defaults ? INDUSTRIES.seedItems(industry).map(x => x.name) : [];
  try {
    const [forms] = await q(`SELECT fields FROM \`${prefix}lead_forms\` WHERE fields IS NOT NULL`);
    for (const f of forms) {
      let arr = []; try { arr = JSON.parse(f.fields || '[]'); } catch (e) { /* ignore */ }
      for (const fld of Array.isArray(arr) ? arr : []) if (fld && fld.map === 'product') for (const o of fld.options || []) want.push(String(o));
    }
  } catch (e) { /* lead_forms nahi hai to chalega */ }
  let n = 0;
  for (const raw of want) {
    const name = raw.trim().slice(0, 255);
    if (!name || name.toLowerCase() === 'others' || names.has(name.toLowerCase())) continue;
    await q(`INSERT INTO \`${prefix}products\` (name,category,status) VALUES (?,?,?)`, [name, cat, 'Active']);
    names.add(name.toLowerCase()); n++;
  }
  return n;
};
db.syncItems = syncItems;

const seedProducts = async prefix => {
  const seed = [['Product Management System', 'Manage products, stock and catalogue'], ['POS Basic', 'Billing and invoices'],
    ['POS + Waiter Management', 'POS with waiter accounts and tracking'],
    ['POS + Waiter Management + Table Order System', 'POS, waiters and table ordering'],
    ['Basic Website', 'Simple business website'], ['Ecommerce Website', 'Online store with orders and payments'],
    ['Mobile Application', 'Mobile app for your business']];
  for (const [name, description] of seed) await db.raw.query(`INSERT INTO \`${prefix}products\` (name,description) VALUES (?,?)`, [name, description]);
};

db.init = async () => {
  // GoDaddy / cPanel par DB user ko CREATE DATABASE ki permission nahi hoti (database cPanel se banta hai).
  // Isliye yahan fail ho to ignore karte hain; database pehle se bana hona chahiye.
  try {
    const c = await mysql.createConnection({ host: DB_HOST, user: DB_USER, password: DB_PASSWORD });
    await c.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
    await c.end();
  } catch (e) { console.log('CREATE DATABASE skip (cPanel me DB pehle se banao):', e.code || e.message); }
  const raw = mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASSWORD, database: DB_NAME,
                                 dateStrings: true, decimalNumbers: true, connectionLimit: 10 });
  // Har connection par India time (attendance / CURDATE() sahi din dikhaye)
  raw.pool.on('connection', conn => conn.query(`SET time_zone='${TZ_OFFSET}'`));
  db.raw = raw;
  await secret.load(raw); // login ki chaabi database me save: restart par bhi koi logout nahi

  // db.pool: routes isse hi query karte hain. Ye us request ke CRM ke prefix ke saath table naam badal deta hai.
  db.pool = {
    pool: raw.pool,
    query: (sql, params) => raw.query(rewrite(sql, curPrefix()), params),
    execute: (sql, params) => raw.execute(rewrite(sql, curPrefix()), params),
    getConnection: async () => {
      const prefix = curPrefix(), conn = await raw.getConnection();
      for (const m of ['query', 'execute']) {
        if (typeof conn[m] !== 'function') continue;
        const orig = conn[m].bind(conn);
        conn[m] = (sql, params) => orig(rewrite(sql, prefix), params);
      }
      return conn;
    },
  };

  // CRM registry (har naye CRM ki ek row)
  await raw.query(`CREATE TABLE IF NOT EXISTS crm_tenants (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) NOT NULL,
    prefix VARCHAR(20) NOT NULL, admin_user VARCHAR(100) NULL, industry VARCHAR(50) NOT NULL DEFAULT 'general', items_seeded TINYINT NOT NULL DEFAULT 0, active TINYINT NOT NULL DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
  // Pehle bani registry table me industry column jodo
  const [hasInd] = await raw.query(`SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name='crm_tenants' AND column_name='industry'`, [DB_NAME]);
  if (!hasInd.length) await raw.query(`ALTER TABLE crm_tenants ADD COLUMN industry VARCHAR(50) NOT NULL DEFAULT 'general'`);
  const [hasSeed] = await raw.query(`SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name='crm_tenants' AND column_name='items_seeded'`, [DB_NAME]);
  if (!hasSeed.length) await raw.query(`ALTER TABLE crm_tenants ADD COLUMN items_seeded TINYINT NOT NULL DEFAULT 0`);

  // Platform (owner) panel ke liye: registration kahan se hua + har login ka record
  for (const [col, def] of [['reg_ip', 'VARCHAR(64) NULL'], ['reg_country', 'VARCHAR(80) NULL'], ['reg_region', 'VARCHAR(120) NULL'], ['reg_city', 'VARCHAR(120) NULL'],
                            ['reg_device', 'VARCHAR(120) NULL'], ['reg_source', 'VARCHAR(255) NULL']]) {
    const [h] = await raw.query(`SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name='crm_tenants' AND column_name=?`, [DB_NAME, col]);
    if (!h.length) await raw.query(`ALTER TABLE crm_tenants ADD COLUMN ${col} ${def}`);
  }
  await raw.query(`CREATE TABLE IF NOT EXISTS platform_logins (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL DEFAULT 0, tenant_name VARCHAR(255) NULL,
    role VARCHAR(20) NULL, username VARCHAR(120) NULL, person VARCHAR(160) NULL, department VARCHAR(80) NULL, ip VARCHAR(64) NULL, country VARCHAR(80) NULL,
    region VARCHAR(120) NULL, city VARCHAR(120) NULL, device VARCHAR(120) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pl_tenant (tenant_id, created_at), INDEX idx_pl_time (created_at))`);

  // Main CRM
  await setupTables('');
  const [[{ a }]] = await raw.query('SELECT COUNT(*) a FROM admins');
  if (!a) {
    const username = (ADMIN_USER || 'admin').trim().toLowerCase(), password = ADMIN_PASS || 'Admin@123';
    await raw.query('INSERT INTO admins (username,name,password_hash) VALUES (?,?,?)', [username, ADMIN_NAME || 'Admin', await bcrypt.hash(password, 10)]);
    console.log(`Admin account bana diya -> username: ${username}  (password: .env ke ADMIN_PASS wala). Login ke baad Settings me password badal lo.`);
  }
  const [[{ n }]] = await raw.query('SELECT COUNT(*) n FROM products');
  if (!n) await seedProducts('');

  // Baaki sab CRM (naye columns agar aaye ho to unme bhi jud jayen)
  const [others] = await raw.query('SELECT id,prefix FROM crm_tenants');
  for (const t of others) await setupTables(t.prefix);
  if (others.length) console.log(`${others.length} extra CRM(s) ready.`);

  // Ek baar (har CRM ke liye): Courses / Products page khali ho to standard items bharo, aur forms ke dropdown wale items bhi jodo.
  // Uske baad items_seeded=1, isliye admin jo delete kare wo dobara wapas nahi aata.
  const [pending] = await raw.query('SELECT id,prefix,industry FROM crm_tenants WHERE items_seeded=0');
  for (const t of pending) {
    try {
      const [[{ c }]] = await raw.query(`SELECT COUNT(*) c FROM \`${t.prefix}products\``);
      const n = await syncItems(t.prefix, t.industry, { defaults: c === 0 });
      await raw.query('UPDATE crm_tenants SET items_seeded=1 WHERE id=?', [t.id]);
      if (n) console.log(`CRM ${t.id}: ${n} items jode gaye (Courses / Products page).`);
    } catch (e) { console.log(`CRM ${t.id} items sync skip:`, e.message); }
  }
};

// Naya fresh CRM banao (script: npm run crm -- create ...). Poori tarah khali: na data, na products (demoProducts:true ho to sample products)
db.createTenant = async ({ name, username, password, adminName, email, industry = 'general', demoProducts = false }) => {
  if (!INDUSTRIES.exists(industry)) industry = 'general';
  username = String(username || '').trim().toLowerCase();
  const all = [MAIN, ...(await db.raw.query('SELECT id,prefix FROM crm_tenants')).at(0)];
  for (const t of all) {
    const [[dup]] = await db.raw.query(`SELECT id FROM \`${t.prefix}admins\` WHERE username=?`, [username]);
    if (dup) throw Object.assign(new Error(`"${username}" pehle se kisi CRM me admin hai. Dusra email use karo.`), { code: 'DUP' });
  }
  const [x] = await db.raw.query('INSERT INTO crm_tenants (name,prefix,admin_user,industry) VALUES (?,?,?,?)', [name, 'pending', username, industry]);
  const prefix = `t${x.insertId}_`;
  try {
    await db.raw.query('UPDATE crm_tenants SET prefix=? WHERE id=?', [prefix, x.insertId]);
    await setupTables(prefix);
    await db.raw.query(`INSERT INTO \`${prefix}admins\` (username,name,email,password_hash) VALUES (?,?,?,?)`,
      [username, adminName || name, email || (username.includes('@') ? username : null), await bcrypt.hash(password, 10)]);
    // Naya CRM khali rehta hai, sirf us business ke Products / Courses / Services pehle se bhare jate hain
    if (industry !== 'general') await seedIndustryItems(prefix, industry);
    else if (demoProducts) await seedProducts(prefix);
    await db.raw.query('UPDATE crm_tenants SET items_seeded=1 WHERE id=?', [x.insertId]);
  } catch (e) { await db.raw.query('DELETE FROM crm_tenants WHERE id=?', [x.insertId]); throw e; }
  db.dropCache();
  return { id: x.insertId, prefix, industry };
};

// Kisi CRM me us business ke default items (Courses / Services ...) me se jo nahi hain wo jod do (purane items ko haath nahi lagata)
db.addMissingItems = async id => {
  const [[t]] = await db.raw.query('SELECT id,prefix,industry FROM crm_tenants WHERE id=?', [id]);
  if (!t) throw new Error('Is number ka CRM nahi mila.');
  return syncItems(t.prefix, t.industry, { defaults: true });
};

// CRM ke saare tables hata do (data bhi chala jayega)
db.dropTenant = async id => {
  const [[t]] = await db.raw.query('SELECT id,prefix FROM crm_tenants WHERE id=?', [id]);
  if (!t) throw new Error('Is number ka CRM nahi mila.');
  for (const name of [...Object.keys(SCHEMA), 'admins']) await db.raw.query(`DROP TABLE IF EXISTS \`${t.prefix}${name}\``);
  for (const n of ['recycle_bin', 'recycle_rows', 'hms_records', 'hms_files', 'hms_audit', 'hms_settings']) await db.raw.query(`DELETE FROM ${n} WHERE tenant_id=?`, [t.id]).catch(e => { if (e.code !== 'ER_NO_SUCH_TABLE') throw e; });
  await db.raw.query('DELETE FROM crm_tenants WHERE id=?', [t.id]);
  db.dropCache();
};

module.exports = db;
