// Offer letter ka asli PDF file banata hai (email ke attachment ke liye).
// printA4.js ka HTML + CSS ek chhupe iframe me lagakar usse A4 pages me kaatta hai. Paragraph / bullet ke beech page nahi katta.
// Libraries: html2canvas, jspdf  (npm install html2canvas jspdf)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = 794; // A4 chaudai (px, 96 dpi)
const MARGIN_MM = 12;

// PDF me table ki jagah seedha block flow (page ka upar-neeche ka khali hissa hum khud chhodte hain)
const PDF_FIX = `
  html,body{width:${W}px;margin:0;padding:0;background:#fff}
  .sheet{min-height:0!important;padding:0!important;margin:0!important;box-shadow:none!important}
  table.pg,table.pg>thead,table.pg>tfoot,table.pg>tbody,table.pg>tbody>tr,table.pg>tbody>tr>td{display:block!important;width:100%}
  table.pg>thead,table.pg>tfoot{display:none!important}
`;

export const offerPdfDataUrl = async ({ html, css }) => {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${W}px;height:1123px;border:0;visibility:hidden`;
  document.body.appendChild(fr);
  try {
    const d = fr.contentDocument;
    d.open();
    d.write(`<!doctype html><html><head><meta charset="utf-8">
      <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>${css}${PDF_FIX}</style></head><body>${html}</body></html>`);
    d.close();
    const ready = d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve();
    const imgs = Promise.all(Array.from(d.images).map(i => (i.decode ? i.decode().catch(() => {}) : null)));
    await Promise.race([Promise.all([ready, imgs]), sleep(5000)]);
    await sleep(300);

    const body = d.body;
    const totalH = Math.ceil(body.scrollHeight);
    const canvas = await html2canvas(body, { scale: 2, useCORS: true, backgroundColor: '#ffffff', width: W, windowWidth: W, windowHeight: totalH });
    const f = canvas.width / W; // canvas px per css px

    // Page todne ki safe jagah: paragraph / bullet / heading / box ka upar ka kinara
    const base = body.getBoundingClientRect().top;
    const cands = Array.from(d.querySelectorAll('.olb > p, .olb > div, .olb li:not(:first-child), .olb .end, .olb .olbot'))
      .map(e => Math.round(e.getBoundingClientRect().top - base)).filter(v => v > 0).sort((a, b) => a - b);
    const pageH = Math.floor(((297 - MARGIN_MM * 2) / 210) * W); // ek page me kitna content (css px)
    const cuts = [];
    let y = 0;
    while (y < totalH - 2) {
      let end = y + pageH;
      if (end >= totalH) end = totalH;
      else {
        const ok = cands.filter(v => v > y + pageH * 0.45 && v <= end);
        if (ok.length) end = ok[ok.length - 1];
      }
      cuts.push([y, end]); y = end;
    }

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    cuts.forEach(([a, b], i) => {
      const h = Math.max(1, Math.round((b - a) * f));
      const part = document.createElement('canvas');
      part.width = canvas.width; part.height = h;
      part.getContext('2d').drawImage(canvas, 0, Math.round(a * f), canvas.width, h, 0, 0, canvas.width, h);
      if (i) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, MARGIN_MM, 210, (b - a) * (210 / W), undefined, 'FAST');
    });
    return pdf.output('datauristring');
  } finally { fr.remove(); }
};