// Platform (owner) panel ke liye record: registration kahan se hua aur kisne kab login kiya.
// Ye sab background me chalta hai, isliye kuch fail bhi ho to login / registration par asar nahi padta.
const db = require('../config/db');

const cache = new Map(); // ip -> { at, geo }  (ek ip ka baar-baar lookup na ho)
const isPrivate = ip => !ip || /^(::1|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fc|fd|fe80)/i.test(ip);
const cleanIp = ip => String(ip || '').replace(/^::ffff:/, '');

// IP se approximate sheher / desh (free ip-api.com). Na mile to khali. Cloudflare ho to uska country header pehle liya jata hai.
const geoOf = async (req, ip) => {
  const cf = req.headers['cf-ipcountry'];
  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.geo;
  let geo = { country: cf && cf !== 'XX' ? String(cf) : '', region: '', city: '' };
  if (!isPrivate(ip) && typeof fetch === 'function') {
    try {
      const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city`, { signal: AbortSignal.timeout(3000) });
      const j = await r.json();
      if (j && j.status === 'success') geo = { country: j.country || geo.country, region: j.regionName || '', city: j.city || '' };
    } catch (e) { /* lookup na ho paya, koi baat nahi */ }
  }
  cache.set(ip, { at: Date.now(), geo });
  if (cache.size > 2000) cache.clear();
  return geo;
};

// User-Agent se chhota naam: "Chrome · Android"
const deviceOf = ua => {
  ua = String(ua || '');
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipad|ios/i.test(ua) ? 'iPhone/iPad' : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'Mac' : /linux/i.test(ua) ? 'Linux' : '';
  const br = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' · ') || 'Unknown';
};

const who = req => { const ip = cleanIp(req.ip || (req.headers['x-forwarded-for'] || '').split(',')[0]); return { ip, device: deviceOf(req.headers['user-agent']) }; };

// Kisi ne login kiya (admin ya employee)
exports.login = (req, tenant, role, row) => {
  if (!req || !tenant) return;
  const { ip, device } = who(req);
  geoOf(req, ip).then(g => db.raw.query(
    'INSERT INTO platform_logins (tenant_id,tenant_name,role,username,person,department,ip,country,region,city,device) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [tenant.id || 0, tenant.id ? tenant.name : 'Main CRM', role, row.username || null, row.name || null, row.department || null, ip, g.country, g.region, g.city, device]))
    .catch(e => console.log('platform log skip:', e.message));
};

// Naya CRM register hua: kahan se (IP, sheher, device, kis page se aaya)
exports.registered = (req, tenantId) => {
  if (!req || !tenantId) return;
  const { ip, device } = who(req);
  const src = String(req.headers.referer || req.headers.origin || '').slice(0, 255);
  geoOf(req, ip).then(g => db.raw.query('UPDATE crm_tenants SET reg_ip=?, reg_country=?, reg_region=?, reg_city=?, reg_device=?, reg_source=? WHERE id=?',
    [ip, g.country, g.region, g.city, device, src, tenantId]))
    .catch(e => console.log('platform reg skip:', e.message));
};
