const crypto = require('crypto');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pj = publicKey.export({ format: 'jwk' }), vj = privateKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(pj.x, 'base64url'), Buffer.from(pj.y, 'base64url')]).toString('base64url');
console.log('\nAdd these 3 lines to .env (and to the GoDaddy environment variables):\n');
console.log('VAPID_PUBLIC_KEY=' + pub);
console.log('VAPID_PRIVATE_KEY=' + vj.d);
console.log('VAPID_SUBJECT=mailto:aapka-email@example.com\n');
console.log('Note: never share the private key or commit it to GitHub.\n');
