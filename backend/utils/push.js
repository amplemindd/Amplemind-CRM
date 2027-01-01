const db = require('../config/db');

let wp = null, tried = false;
const init = () => {
  if (tried) return !!wp;
  tried = true;
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv) { console.log('Push: VAPID keys are not set, so no notification is sent while the app is closed. (Run npm run vapid to create keys)'); return false; }
  try { wp = require('web-push'); wp.setVapidDetails(subject || 'mailto:admin@example.com', pub, priv); return true; }
  catch (e) { wp = null; console.log('Push: web-push package not found. Run `npm install`:', e.message); return false; }
};

exports.publicKey = () => (init() ? process.env.VAPID_PUBLIC_KEY : null);

exports.send = async (to_role, to_id, payload) => {
  try {
    if (!init()) return;
    const [subs] = to_role === 'admin'
      ? await db.pool.query("SELECT * FROM push_subs WHERE user_role='admin'")
      : await db.pool.query("SELECT * FROM push_subs WHERE user_role='employee' AND user_id=?", [to_id]);
    const call = payload.kind === 'call' || payload.kind === 'call_end';
    await Promise.all(subs.map(async s => {
      const sub = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
      const body = JSON.stringify({ ...payload, url: s.app ? `/${s.app}/` : '/' });
      try { await wp.sendNotification(sub, body, { TTL: call ? 30 : 86400, urgency: 'high' }); }
      catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await db.pool.query('DELETE FROM push_subs WHERE id=?', [s.id]); // phone ne app hata di
        else console.error('push error:', e.statusCode || e.message);
      }
    }));
  } catch (e) { console.error('push error:', e.message); }
};
