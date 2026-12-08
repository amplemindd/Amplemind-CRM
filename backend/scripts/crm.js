// Multiple CRM manage karne ki script (har CRM ka alag login, alag fresh data, same server + same database).
//
//   npm run crm -- create "Company Name" email@x.com Password123          -> naya fresh CRM + admin login
//   npm run crm -- create "Company Name" email@x.com Password123 --industry=school  -> kisi business type ka CRM (keys: backend/config/industries.js)
//   npm run crm -- list                                                   -> sab CRM
//   npm run crm -- password email@x.com NayaPassword                      -> kisi CRM ke admin ka password reset
//   npm run crm -- add-items <id>                                         -> us CRM me business ke naye default items (courses / services) jod do
//   npm run crm -- disable <id>   /   npm run crm -- enable <id>          -> login band / chalu (data safe)
//   npm run crm -- delete <id>                                            -> CRM aur uska poora data hamesha ke liye hata do
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const INDUSTRIES = require('../config/industries');

const [, , cmd, ...args] = process.argv;
const flags = args.filter(a => a.startsWith('--')), rest = args.filter(a => !a.startsWith('--'));
const usage = () => { console.log(require('fs').readFileSync(__filename, 'utf8').split('\n').slice(1, 10).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); };

(async () => {
  await db.init();
  const rows = async () => (await db.raw.query('SELECT * FROM crm_tenants ORDER BY id'))[0];

  if (cmd === 'create') {
    const [name, email, password] = rest;
    if (!name || !email || !password) usage();
    if (password.length < 6) throw new Error('Password kam se kam 6 akshar ka rakho.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Sahi email daalo.');
    const ind = (flags.find(x => x.startsWith('--industry=')) || '').slice(11) || 'general';
    if (!INDUSTRIES.exists(ind)) throw new Error(`Ye business type nahi mila: ${ind}. Keys: ` + INDUSTRIES.publicList().map(x => x.key).join(', '));
    const t = await db.createTenant({ name, username: email, password, industry: ind, demoProducts: flags.includes('--demo') });
    console.log(`\nNaya CRM ready (id ${t.id}).\n  Business: ${ind}\n  Company : ${name}\n  Login   : ${email.toLowerCase()}\n  Password: ${password}\n  Page    : /admin  (ya  /#/admin/login)\nEk dum khali (fresh) hai.`);
  } else if (cmd === 'list') {
    const r = await rows();
    console.log('id 0  | Main CRM (.env wala admin)  | active');
    r.forEach(t => console.log(`id ${t.id} | ${t.name} | ${t.admin_user} | ${t.industry} | ${t.active ? 'active' : 'DISABLED'} | ${t.created_at}`));
    if (!r.length) console.log('(koi extra CRM nahi)');
  } else if (cmd === 'password') {
    const [email, pass] = rest;
    if (!email || !pass || pass.length < 6) usage();
    let done = false;
    for (const t of [db.MAIN, ...(await rows())]) {
      const [x] = await db.raw.query(`UPDATE \`${t.prefix}admins\` SET password_hash=? WHERE username=?`, [await bcrypt.hash(pass, 10), email.toLowerCase()]);
      if (x.affectedRows) { console.log(`Done. "${email}" (${t.name}) ka naya password set ho gaya.`); done = true; }
    }
    if (!done) console.log('Is email/username ka admin nahi mila.');
  } else if (cmd === 'disable' || cmd === 'enable') {
    const [id] = rest;
    if (!Number(id)) usage();
    const [x] = await db.raw.query('UPDATE crm_tenants SET active=? WHERE id=?', [cmd === 'enable' ? 1 : 0, id]);
    console.log(x.affectedRows ? `CRM ${id} ${cmd}d. (15 second me asar)` : 'Is id ka CRM nahi mila.');
  } else if (cmd === 'add-items') {
    const [id] = rest;
    if (!Number(id)) usage();
    const n = await db.addMissingItems(id);
    console.log(n ? `CRM ${id} me ${n} naye items jud gaye.` : `CRM ${id} me sab default items pehle se hain.`);
  } else if (cmd === 'delete') {
    const [id] = rest;
    if (!Number(id)) usage();
    await db.dropTenant(id);
    console.log(`CRM ${id} aur uska saara data hata diya.`);
  } else usage();
  process.exit(0);
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
