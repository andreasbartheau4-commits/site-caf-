// Tous les calculs : montants des documents, encaissements, cotisations URSSAF (avec ACRE), TVA, échéances
import { state, S, client } from './store.js';
import { r2, today, addDays, daysBetween, ymd, inRange, MONTHS, eur, fdate } from './util.js';

export function totals(doc) {
  const rem = (+doc.remise || 0) / 100; let ht = 0, tva = 0;
  const byType = { vente: 0, service: 0 }, tvaType = { vente: 0, service: 0 }, byRate = {};
  for (const l of doc.lignes || []) {
    const lh = (+l.qte || 0) * (+l.pu || 0) * (1 - rem);
    const rate = doc.assujetti ? (+l.tva || 0) : 0; const lt = lh * rate / 100; const ty = l.type === 'vente' ? 'vente' : 'service';
    ht += lh; tva += lt; byType[ty] += lh; tvaType[ty] += lt; byRate[rate] = (byRate[rate] || 0) + lt;
  }
  return { ht: r2(ht), tva: r2(tva), ttc: r2(ht + tva), byType, tvaType, byRate, brut: r2(rem < 1 ? ht / (1 - rem) : 0) };
}
export const paid = f => r2((f.paiements || []).reduce((a, p) => a + (+p.montant || 0), 0));
export const avoirsDe = f => state.avoirs.filter(a => a.factureId === f.id);
export const credit = f => r2(avoirsDe(f).filter(a => !a.rembourse).reduce((x, a) => x + totals(a).ttc, 0));
export const reste = f => r2(totals(f).ttc - paid(f) - credit(f));
export function fStatus(f) {
  if (f.statut === 'brouillon') return 'brouillon';
  if (reste(f) <= 0.004) return credit(f) > 0 && credit(f) >= totals(f).ttc - 0.004 ? 'annulee' : 'payee';
  if (f.echeance && f.echeance < today()) return 'retard';
  return paid(f) > 0 ? 'partielle' : 'envoyee';
}
export const F_LABEL = { brouillon: ['Brouillon', 'mut'], envoyee: ['Envoyée', 'info'], partielle: ['Payée en partie', 'warn'], payee: ['Payée', 'ok'], retard: ['En retard', 'bad'], annulee: ['Annulée (avoir)', 'mut'] };
export function dStatus(d) { if (d.factureId) return 'facture'; if (d.statut === 'envoye' && d.expire && d.expire < today()) return 'expire'; return d.statut; }
export const D_LABEL = { brouillon: ['Brouillon', 'mut'], envoye: ['Envoyé', 'info'], accepte: ['Accepté', 'ok'], refuse: ['Refusé', 'bad'], expire: ['Expiré', 'warn'], facture: ['Facturé', 'ok'] };
export const joursRetard = f => f.echeance ? Math.max(0, daysBetween(f.echeance, today())) : 0;

export function nextNumero(kind) {
  const y = new Date().getFullYear(); const s = S();
  const pre = (kind === 'devis' ? s.prefixDevis : kind === 'avoir' ? s.prefixAvoir : s.prefixFacture) + '-' + y + '-';
  const list = kind === 'devis' ? state.devis : kind === 'avoir' ? state.avoirs : state.factures;
  const max = list.reduce((m, d) => d.numero && d.numero.startsWith(pre) ? Math.max(m, parseInt(d.numero.slice(pre.length)) || 0) : m, 0);
  return pre + String(max + 1).padStart(3, '0');
}

// chiffre d'affaires encaissé (base des cotisations en micro-entreprise)
export function encaissements(from, to) {
  let vente = 0, service = 0, tvaService = 0, total = 0;
  for (const f of state.factures) {
    if (f.statut === 'brouillon') continue; const t = totals(f); if (t.ttc <= 0) continue;
    for (const p of f.paiements || []) if (inRange(p.date, from, to)) { const k = (+p.montant || 0) / t.ttc; vente += t.byType.vente * k; service += t.byType.service * k; tvaService += t.tvaType.service * k; total += +p.montant || 0; }
  }
  for (const a of state.avoirs) { if (!a.rembourse || !inRange(a.rembourseLe || a.date, from, to)) continue; const t = totals(a); vente -= t.byType.vente; service -= t.byType.service; tvaService -= t.tvaType.service; total -= t.ttc; }
  return { vente: r2(vente), service: r2(service), ca: r2(vente + service), tvaService: r2(tvaService), ttc: r2(total) };
}
export function depenses(from, to) {
  let ttc = 0, tva = 0; for (const d of state.depenses) if (inRange(d.date, from, to)) { ttc += +d.ttc || 0; tva += +d.tva || 0; }
  return { ttc: r2(ttc), tva: r2(tva), ht: r2(ttc - tva) };
}
export function periods(year, mode, kind) {
  const out = [];
  if (mode === 'mensuel') for (let m = 0; m < 12; m++) out.push({ key: `${kind}-${year}-M${m + 1}`, label: MONTHS[m] + ' ' + year, from: ymd(year, m, 1), to: ymd(year, m + 1, 0), due: kind === 'tva' ? ymd(year, m + 1, 24) : ymd(year, m + 2, 0) });
  else for (let q = 0; q < 4; q++) out.push({ key: `${kind}-${year}-T${q + 1}`, label: `T${q + 1} ${year}`, from: ymd(year, q * 3, 1), to: ymd(year, q * 3 + 3, 0), due: kind === 'tva' ? ymd(year, q * 3 + 3, 24) : ymd(year, q * 3 + 4, 0) });
  return out;
}

// ACRE : du début d'activité à la fin du 3e trimestre civil suivant ; −25 % (création depuis le 1er juillet 2026) ou −50 % avant
export const ACRE_URL = 'https://www.autoentrepreneur.urssaf.fr/portail/accueil/une-question/toutes-les-fiches-pratiques/demander-lacre.html';
export function acreInfo() {
  const s = S(); if (!s.acreStatut || !s.acreDebut) return null;
  const d = new Date(s.acreDebut + 'T12:00'); const q = Math.floor(d.getMonth() / 3);
  return { debut: s.acreDebut, fin: ymd(d.getFullYear(), q * 3 + 12, 0), reduc: s.acreDebut >= '2026-07-01' ? 25 : 50, limite: addDays(s.acreDebut, 60), actif: s.acreStatut === 'accordee', statut: s.acreStatut };
}
export function cotisations(from, to) {
  const s = S(); const a = acreInfo();
  const cot = (x, y, k) => { if (x > y) return 0; const e = encaissements(x, y); return (e.vente * s.tauxVente / 100 + e.service * s.tauxService / 100) * k; };
  if (!a || !a.actif || to < a.debut || from > a.fin) return r2(cot(from, to, 1));
  const k = 1 - a.reduc / 100; const d1 = from > a.debut ? from : a.debut, d2 = to < a.fin ? to : a.fin;
  return r2(cot(from, addDays(d1, -1), 1) + cot(d1, d2, k) + cot(addDays(d2, 1), to, 1));
}
export function impot(from, to) {
  const s = S(); const e = encaissements(from, to);
  if (s.vl) return r2(e.vente * s.tauxVlVente / 100 + e.service * s.tauxVlService / 100);
  const ab = k => (ACTIVITES_ABATT[k] || 50) / 100;
  return r2((e.vente * (1 - 0.71) + e.service * (1 - ab(s.activite))) * (+s.tauxIR || 0) / 100);
}
const ACTIVITES_ABATT = { vente: 71, bic: 50, bnc: 34, cipav: 34 };
export function urssafCalc(p) { const e = encaissements(p.from, p.to); const cot = cotisations(p.from, p.to); const s = S(); const vl = s.vl ? r2(e.vente * s.tauxVlVente / 100 + e.service * s.tauxVlService / 100) : 0; return { ...e, cot, vl, total: r2(cot + vl) }; }
export function tvaCalc(p) {
  let coll = 0; for (const f of state.factures) if (f.statut !== 'brouillon' && inRange(f.date, p.from, p.to)) coll += totals(f).tvaType.vente;
  for (const a of state.avoirs) if (inRange(a.date, p.from, p.to)) coll -= totals(a).tvaType.vente;
  const e = encaissements(p.from, p.to); const d = depenses(p.from, p.to); coll = r2(coll + e.tvaService);
  return { coll, ded: d.tva, net: r2(coll - d.tva) };
}
export function net(from, to) {
  const e = encaissements(from, to); const d = depenses(from, to); const cot = cotisations(from, to); const imp = impot(from, to);
  const tva = S().regimeTva === 'reel' ? Math.max(0, tvaCalc({ from, to }).net) : 0;
  return { enc: e.ttc, dep: d.ttc, cot, imp, tva, net: r2(e.ttc - d.ttc - cot - imp - tva), aMettre: r2(cot + imp + tva) };
}

// ce qu'il y a à faire, trié par urgence
export function tasks() {
  const out = []; const s = S(); const t = today(); const nom = id => (client(id) || {}).nom || 'Client';
  for (const f of state.factures) {
    const st = fStatus(f);
    if (st === 'retard') out.push({ p: 0, kind: 'bad', title: `Relancer ${nom(f.clientId)}`, sub: `${f.numero} · ${eur(reste(f))} · ${joursRetard(f)} j de retard`, go: `facture:${f.id}` });
    if (st === 'brouillon') out.push({ p: 2, kind: 'info', title: `Facture à envoyer · ${nom(f.clientId)}`, sub: `${eur(totals(f).ttc)} · brouillon du ${fdate(f.date)}`, go: `facture:${f.id}` });
  }
  for (const d of state.devis) { const st = dStatus(d);
    if (st === 'envoye' && daysBetween(d.envoyeLe || d.date, t) >= 7) out.push({ p: 1, kind: 'warn', title: `Relancer le devis ${d.numero}`, sub: `${nom(d.clientId)} · sans réponse depuis ${daysBetween(d.envoyeLe || d.date, t)} j`, go: `devis:${d.id}` });
    if (st === 'accepte') out.push({ p: 1, kind: 'ok', title: `Facturer le devis ${d.numero}`, sub: `${nom(d.clientId)} · ${eur(totals(d).ttc)}`, go: `devis:${d.id}` });
  }
  const ac = acreInfo();
  if (s.acreStatut === 'a_demander' && !s.acreDebut) out.push({ p: 0, kind: 'bad', title: 'ACRE : indique ta date de début d\'activité', sub: 'Le délai pour la demander en dépend', go: 'route:urssaf' });
  if (ac && ac.statut === 'a_demander') { const j = daysBetween(t, ac.limite); out.push({ p: 0, kind: j <= 15 ? 'bad' : 'warn', title: j < 0 ? 'ACRE : délai dépassé' : `Demander l'ACRE avant le ${fdate(ac.limite)}`, sub: j < 0 ? 'Contacte l\'URSSAF rapidement' : `Plus que ${j} jour${j > 1 ? 's' : ''}`, go: 'route:urssaf' }); }
  const y = new Date().getFullYear();
  for (const p of [...periods(y - 1, s.urssafPeriode, 'urssaf'), ...periods(y, s.urssafPeriode, 'urssaf')]) {
    if (p.to >= t || state.declarations[p.key] || daysBetween(p.due, t) > 45 || daysBetween(t, p.due) > 31) continue;
    const c = urssafCalc(p); out.push({ p: daysBetween(t, p.due) < 7 ? 0 : 2, kind: p.due < t ? 'bad' : 'warn', title: `Déclarer ton chiffre d'affaires · ${p.label}`, sub: `${eur(c.ca)} · environ ${eur(c.total)} à payer · avant le ${fdate(p.due)}`, go: 'route:urssaf' });
  }
  return out.sort((a, b) => a.p - b.p);
}
export function echeances(from, to) {
  const ev = []; const t = today(); const s = S(); const push = (date, label, kind, go) => { if (inRange(date, from, to)) ev.push({ date, label, kind, go }); };
  for (const f of state.factures) if (f.statut !== 'brouillon' && reste(f) > 0.004 && f.echeance) push(f.echeance, `Échéance ${f.numero} · ${(client(f.clientId) || {}).nom || ''} · ${eur(reste(f))}`, f.echeance < t ? 'bad' : 'info', `facture:${f.id}`);
  for (const d of state.devis) if (dStatus(d) === 'envoye' && d.expire) push(d.expire, `Fin de validité du devis ${d.numero}`, 'warn', `devis:${d.id}`);
  const y = new Date().getFullYear();
  for (const p of [...periods(y - 1, s.urssafPeriode, 'urssaf'), ...periods(y, s.urssafPeriode, 'urssaf'), ...periods(y + 1, s.urssafPeriode, 'urssaf')]) if (!state.declarations[p.key]) push(p.due, `Déclaration URSSAF · ${p.label}`, p.due < t ? 'bad' : 'warn', 'route:urssaf');
  if (s.regimeTva === 'reel') for (const p of [...periods(y, 'mensuel', 'tva'), ...periods(y + 1, 'mensuel', 'tva')]) if (!state.declarations[p.key]) push(p.due, `Déclaration de TVA · ${p.label}`, 'warn', 'route:tva');
  const ac = acreInfo(); if (ac) { if (ac.statut === 'a_demander') push(ac.limite, 'Date limite de demande de l\'ACRE', 'bad', 'route:urssaf'); if (ac.actif) push(ac.fin, `Fin de l'ACRE (−${ac.reduc} %)`, 'info', 'route:urssaf'); }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}
// registres obligatoires
export function livreRecettes(y) {
  const ys = String(y), out = []; const nom = id => (client(id) || {}).nom || '';
  for (const f of state.factures) { const t = totals(f); const nat = t.byType.vente && t.byType.service ? 'Vente et prestation' : t.byType.vente ? 'Vente de marchandises' : 'Prestation de services';
    for (const p of f.paiements || []) if ((p.date || '').startsWith(ys)) out.push({ date: p.date, piece: f.numero || '', client: nom(f.clientId), nature: nat, montant: +p.montant || 0, mode: p.mode || '' }); }
  for (const a of state.avoirs) if (a.rembourse && (a.rembourseLe || a.date || '').startsWith(ys)) out.push({ date: a.rembourseLe || a.date, piece: a.numero, client: nom(a.clientId), nature: 'Remboursement (avoir)', montant: -totals(a).ttc, mode: a.mode || '' });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
export const registreAchats = y => state.depenses.filter(d => (d.date || '').startsWith(String(y))).sort((a, b) => a.date.localeCompare(b.date));
