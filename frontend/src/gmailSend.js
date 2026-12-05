// Apne Google (Gmail) account se seedha email bhejna, PDF attachment ke saath.
// Ek baar setup: Google Cloud me OAuth Client ID banakar neeche paste karo (steps README / chat me diye hain).
// Client ID secret nahi hota, GitHub par rakhna theek hai.
export const GOOGLE_CLIENT_ID = '';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
let token = null; // { value, exp }

const loadGis = () => new Promise((resolve, reject) => {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return resolve();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => resolve();
  s.onerror = () => reject(new Error('Could not load Google sign-in. Check your internet connection.'));
  document.head.appendChild(s);
});

// Google sign-in popup (button dabane ke turant baad hi call karo, warna browser popup rok deta hai)
export const getGmailToken = async () => {
  if (token && token.exp > Date.now() + 60000) return token.value;
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPE,
      callback: r => {
        if (!r || r.error || !r.access_token) return reject(new Error((r && (r.error_description || r.error)) || 'Google sign-in was cancelled'));
        token = { value: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        resolve(token.value);
      },
      error_callback: () => reject(new Error('Google sign-in was closed or blocked. Please allow pop-ups and try again.')),
    });
    client.requestAccessToken({ prompt: '' });
  });
};

const b64 = s => btoa(unescape(encodeURIComponent(s)));
const lines = s => (String(s).match(/.{1,76}/g) || ['']).join('\r\n');

const buildMime = ({ to, subject, text, filename, pdfB64 }) => {
  const bd = 'ample_' + Math.random().toString(36).slice(2);
  return [
    `To: ${to}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${bd}"`,
    '',
    `--${bd}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    lines(b64(text)),
    `--${bd}`,
    `Content-Type: application/pdf; name="${filename}"`,
    `Content-Disposition: attachment; filename="${filename}"`,
    'Content-Transfer-Encoding: base64',
    '',
    lines(pdfB64),
    `--${bd}--`,
    '',
  ].join('\r\n');
};

// pdfDataUrl = "data:application/pdf;...;base64,XXXX". From address = jis Google account se login kiya wahi.
export const sendGmail = async ({ to, subject, text, filename, pdfDataUrl, accessToken }) => {
  const pdfB64 = String(pdfDataUrl).split(',').pop();
  const r = await fetch('https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'message/rfc822' },
    body: buildMime({ to, subject, text, filename, pdfB64 }),
  });
  if (r.ok) return r.json();
  if (r.status === 401) token = null;
  let msg = '';
  try { msg = (await r.json()).error.message; } catch (e) { /* ignore */ }
  if (r.status === 403) throw new Error('Gmail did not allow this. Check that the Gmail API is enabled and your email is added as a Test user. ' + msg);
  throw new Error(msg || 'Could not send the email');
};

// PDF ko computer / phone me download karo (Client ID na ho to fallback)
export const downloadDataUrl = (dataUrl, filename) => {
  const bin = atob(String(dataUrl).split(',').pop());
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};