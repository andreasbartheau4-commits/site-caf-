// Devis, factures et avoirs : mise en page, aperçu, PDF A4 et partage (Mail, WhatsApp, Fichiers…)
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { S, client, state } from './store.js';
import { totals, paid, reste, credit, avoirsDe, fStatus, dStatus } from './calc.js';
import { esc, eur, num, fdate } from './util.js';
import { isPro } from './billing.js';
import { APP } from './config.js';

const DOC_CSS = `
*{box-sizing:border-box}html{color-scheme:light}body{margin:0;background:#fff;color:#111;font:12.5px/1.45 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.doc{max-width:760px;margin:0 auto;padding:36px 34px;color:#111}
.top{display:flex;justify-content:space-between;gap:20px;margin-bottom:26px}
.who{width:50%}.who h1{font-size:20px;margin:0 0 4px;font-weight:700;letter-spacing:-.01em}
.logo{display:block;max-height:64px;max-width:200px;margin-bottom:10px}
.meta{text-align:right}.meta .big{font-size:22px;font-weight:800;letter-spacing:.06em;color:#1f5f4f;text-transform:uppercase}
.to{background:#f2f5f4;border-radius:8px;padding:12px 14px;margin-left:auto;width:48%}
.to small{display:block;font-size:10.5px;color:#666;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px}
table{width:100%;border-collapse:collapse;margin-top:24px}
th{text-align:left;color:#555;border-bottom:1.5px solid #111;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;padding:7px 8px;font-weight:600}
td{border-bottom:1px solid #ddd;padding:8px;vertical-align:top}.n{text-align:right;white-space:nowrap}
.tot{margin-left:auto;width:270px;margin-top:14px}.tot div{display:flex;justify-content:space-between;padding:3px 0}
.tot .big{font-weight:700;font-size:15px;border-top:1.5px solid #111;padding-top:6px;margin-top:4px}
.legal{margin-top:28px;font-size:10px;color:#555;border-top:1px solid #ddd;padding-top:10px}
.sign{margin-top:24px;display:flex;justify-content:flex-end}.sign div{border:1px dashed #aaa;border-radius:8px;width:250px;height:86px;padding:8px;font-size:11px;color:#666}
.stamp{display:inline-block;border:2px solid #b42318;color:#b42318;padding:2px 10px;border-radius:6px;font-weight:700;letter-spacing:.1em;transform:rotate(-4deg);margin-top:6px}.stamp.ok{border-color:#16794c;color:#16794c}
.made{margin-top:14px;font-size:9.5px;color:#999;text-align:center}
@media (max-width:620px){.doc{padding:18px 14px}.top{flex-direction:column}.who,.to{width:auto}.meta{text-align:left}.tot{width:auto}.sign div{width:100%}}`;

const titre = k => ({ devis: 'Devis', facture: 'Facture', avoir: 'Avoir' }[k]);
export function docName(kind, d) { return `${titre(kind)} ${d.numero || 'brouillon'} - ${(client(d.clientId) || {}).nom || ''}`.trim(); }

export function docHtml(kind, d) {
  const s = S(); const c = client(d.clientId) || {}; const t = totals(d); const isF = kind === 'facture', isA = kind === 'avoir';
  const st = isA ? '' : isF ? fStatus(d) : dStatus(d); const orig = isA ? state.factures.find(f => f.id === d.factureId) : null;
  const adr = [s.adresse, [s.cp, s.ville].filter(Boolean).join(' ')].filter(Boolean);
  const legal = [];
  if (!d.assujetti) legal.push('TVA non applicable, art. 293 B du CGI.');
  if (isA) legal.push(`Avoir sur la facture n° ${esc((orig || {}).numero || '')} du ${fdate((orig || {}).date)}. ${esc(d.motif || '')}`);
  else if (isF) { legal.push(`Date d'échéance : ${fdate(d.echeance)}. Pas d'escompte pour paiement anticipé.`); legal.push(`En cas de retard de paiement, des pénalités calculées au taux de ${esc(s.tauxPenalites)} sont exigibles${c.type !== 'particulier' ? ", ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 € (art. L441-10 et D441-5 du Code de commerce)" : ''}.`); }
  else legal.push(`Devis valable jusqu'au ${fdate(d.expire)}. Devis gratuit.`);
  if (s.mentions) legal.push(esc(s.mentions));
  const logo = isPro() && s.logo ? `<img class="logo" src="${s.logo}" alt="">` : '';
  return `<div class="doc">
  <div class="top"><div class="who">${logo}<h1>${esc(s.nom || 'Mon entreprise')}</h1><div>${s.proprio ? esc(s.proprio) + '<br>' : ''}${s.activiteDesc ? esc(s.activiteDesc) + '<br>' : ''}${adr.map(esc).join('<br>')}${s.tel ? '<br>' + esc(s.tel) : ''}${s.email ? '<br>' + esc(s.email) : ''}</div>
    <div style="margin-top:6px;color:#555">${s.siret ? 'SIRET ' + esc(s.siret) : 'SIRET à renseigner'}${s.tvaIntra && d.assujetti ? '<br>TVA ' + esc(s.tvaIntra) : ''}</div></div>
    <div class="meta"><div class="big">${titre(kind)}</div><div><b>N° ${esc(d.numero || 'BROUILLON')}</b></div><div>Date : ${fdate(d.date)}</div>${isA ? `<div>Facture d'origine : ${esc((orig || {}).numero || '')}</div>` : isF ? `<div>Échéance : ${fdate(d.echeance)}</div>` : `<div>Valable jusqu'au : ${fdate(d.expire)}</div>`}
    ${st === 'payee' ? '<div class="stamp ok">PAYÉE</div>' : st === 'brouillon' ? '<div class="stamp">BROUILLON</div>' : ''}</div></div>
  <div class="to"><small>${isA ? 'Avoir au profit de' : isF ? 'Facturé à' : 'Destinataire'}</small><b>${esc(c.nom || '')}</b>${c.contact ? '<br>' + esc(c.contact) : ''}${c.adresse ? '<br>' + esc(c.adresse).replace(/\n/g, '<br>') : ''}${c.siret ? '<br>SIRET ' + esc(c.siret) : ''}${c.email ? '<br>' + esc(c.email) : ''}</div>
  <table><thead><tr><th>Désignation</th><th class="n">Qté</th><th class="n">P.U. HT</th>${d.assujetti ? '<th class="n">TVA</th>' : ''}<th class="n">Total HT</th></tr></thead><tbody>
  ${(d.lignes || []).map(l => `<tr><td>${esc(l.desc)}</td><td class="n">${num(l.qte)}</td><td class="n">${eur(l.pu)}</td>${d.assujetti ? `<td class="n">${String(l.tva).replace('.', ',')} %</td>` : ''}<td class="n">${eur((+l.qte || 0) * (+l.pu || 0))}</td></tr>`).join('')}</tbody></table>
  <div class="tot">${d.remise ? `<div><span>Sous-total HT</span><span>${eur(t.brut)}</span></div><div><span>Remise ${num(d.remise)} %</span><span>−${eur(t.brut - t.ht)}</span></div>` : ''}<div><span>Total HT</span><span>${eur(t.ht)}</span></div>
    ${d.assujetti ? Object.entries(t.byRate).filter(([r]) => +r).map(([r, v]) => `<div><span>TVA ${String(r).replace('.', ',')} %</span><span>${eur(v)}</span></div>`).join('') : ''}
    <div class="big"><span>${isA ? "Montant de l'avoir" : d.assujetti ? 'Total TTC' : 'Net à payer'}</span><span>${eur(t.ttc)}</span></div>
    ${isF && credit(d) > 0 ? `<div><span>Avoir ${avoirsDe(d).filter(a => !a.rembourse).map(a => esc(a.numero)).join(', ')}</span><span>−${eur(credit(d))}</span></div>` : ''}
    ${isF && (paid(d) > 0 || credit(d) > 0) ? `${paid(d) > 0 ? `<div><span>Déjà réglé</span><span>−${eur(paid(d))}</span></div>` : ''}<div style="font-weight:700"><span>Reste dû</span><span>${eur(Math.max(0, reste(d)))}</span></div>` : ''}</div>
  ${d.notes ? `<p style="margin-top:20px;white-space:pre-wrap">${esc(d.notes)}</p>` : ''}
  ${isF && s.iban && reste(d) > 0 ? `<p style="margin-top:16px"><b>Règlement par virement</b><br>IBAN : ${esc(s.iban)}${s.bic ? ' · BIC : ' + esc(s.bic) : ''}<br>Référence : ${esc(d.numero || '')}</p>` : ''}
  ${kind === 'devis' ? '<div class="sign"><div>Bon pour accord — date et signature :</div></div>' : ''}
  <div class="legal">${legal.join('<br>')}</div>
  ${isPro() ? '' : `<div class="made">Document créé avec ${APP.nom}</div>`}</div>`;
}
export const fullDoc = (kind, d) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(docName(kind, d))}</title><style>${DOC_CSS}</style></head><body>${docHtml(kind, d)}</body></html>`;

// PDF A4 : rendu dans un cadre isolé (seuls les styles du document s'appliquent)
export async function makePdf(kind, d) {
  const fr = document.createElement('iframe'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
  fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;background:#fff';
  document.body.appendChild(fr);
  try {
    await new Promise(res => { fr.onload = res; fr.srcdoc = fullDoc(kind, d); setTimeout(res, 3000); });
    const el = fr.contentDocument.querySelector('.doc');
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 794 });
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const W = 210, H = 297, imgW = W, imgH = canvas.height * imgW / canvas.width; const img = canvas.toDataURL('image/jpeg', 0.92);
    let y = 0; pdf.addImage(img, 'JPEG', 0, 0, imgW, imgH);
    while (imgH - y > H + 1) { y += H; pdf.addPage(); pdf.addImage(img, 'JPEG', 0, -y, imgW, imgH); }
    const base64 = pdf.output('datauristring').split(',')[1];
    return { base64, blob: pdf.output('blob'), filename: docName(kind, d).replace(/[\\/:*?"<>|]/g, '') + '.pdf' };
  } finally { fr.remove(); }
}
// partage : sur téléphone, la feuille de partage (Mail, WhatsApp, Fichiers…) ; sur le web, téléchargement
export async function sharePdf(kind, d, { subject = '', text = '' } = {}) {
  if (!Capacitor.isNativePlatform() && window.top !== window) return 'apercu'; // aperçu intégré : téléchargement bloqué par le cadre
  const pdf = await makePdf(kind, d);
  if (Capacitor.isNativePlatform()) {
    const w = await Filesystem.writeFile({ path: pdf.filename, data: pdf.base64, directory: Directory.Cache });
    await Share.share({ title: subject || pdf.filename, text, files: [w.uri], dialogTitle: 'Envoyer le document' });
    return 'partage';
  }
  const file = new File([pdf.blob], pdf.filename, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: subject, text }); return 'partage'; } catch (e) { if (e && e.name === 'AbortError') return 'annule'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(pdf.blob); a.download = pdf.filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  return 'telecharge';
}
