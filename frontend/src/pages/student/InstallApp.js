import { useEffect, useState } from 'react';
import { canInstall, isIOS, isStandalone, promptInstall } from '../../push';

const KEY = 'amplemind_student_install_hide';
const gone = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 86400000; } catch (e) { return false; } };

// "Download app": phone / laptop par is student portal ko app ki tarah install karo (PWA).
// compact = Home par card (X se 7 din ke liye band). Profile par hamesha dikhta hai.
export default function InstallApp({ compact }) {
  const [, tick] = useState(0), [hide, setHide] = useState(gone);
  useEffect(() => {
    const f = () => tick(n => n + 1);
    window.addEventListener('crm-installable', f);
    return () => window.removeEventListener('crm-installable', f);
  }, []);
  if (isStandalone() || (compact && hide)) return null; // app pehle se install hai
  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* ignore */ } setHide(true); };
  return (
    <section className="stp-card stp-install stp-wide" aria-label="Download the app">
      <svg className="stp-ii" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M5 21h14" /></svg>
      <div>
        <b>Get the student app</b>
        <small>{canInstall() ? 'Add it to your home screen. It opens in one tap, like any other app, with no app store.'
          : isIOS() ? 'Tap the Share button, then “Add to Home Screen”.'
            : 'Open your browser menu (⋮) and tap “Install app” or “Add to Home screen”.'}</small>
      </div>
      {canInstall() && <button type="button" className="stp-go small" onClick={promptInstall}>Download app</button>}
      {compact && <button type="button" className="stp-x" aria-label="Hide for now" onClick={close}>×</button>}
    </section>);
}

// Header me chhota "Install" button: sirf tab dikhta hai jab browser install kar sakta hai (Android Chrome / laptop)
export function InstallChip() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick(n => n + 1);
    window.addEventListener('crm-installable', f);
    return () => window.removeEventListener('crm-installable', f);
  }, []);
  if (isStandalone() || !canInstall()) return null;
  return <button type="button" className="stp-chip" onClick={promptInstall}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M5 21h14" /></svg>Install</button>;
}
