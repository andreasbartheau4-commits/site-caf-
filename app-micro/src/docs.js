// Devis, factures, avoirs : liste, éditeur, fiche et actions
import { state, S, save, client, typeParDefaut } from './store.js';
import { totals, paid, reste, fStatus, dStatus, F_LABEL, D_LABEL, nextNumero, joursRetard, credit } from './calc.js';
import { $, $$, uid, r2, eur, num, esc, today, addDays, fdate } from './util.js';
import { icon, badge, empty, toast, openModal, closeModal, confirmBox, sheet } from './ui.js';
import { fullDoc, sharePdf, docName } from './pdf.js';
import { peutCreerDocument, peutCreerClient } from './billing.js';
import { ctx } from './ctx.js';

export const getF = id => state.factures.find(f => f.id === id);
export const getD = id => state.devis.find(d => d.id === id);
export const getA = id => state.avoirs.find(a => a.id === id);
const nomClient = id => (client(id) || {}).nom || 'Client';

export function newDoc(kind, clientId = '') {
  const s = S(); const d = today();
  return { id: uid(), numero: '', clientId, date: d, creeLe: d, expire: addDays(d, s.validiteDevis), echeance: addDays(d, s.delaiPaiement), lignes: [{ desc: '', type: typeParDefaut(), qte: 1, pu: '', tva: 20 }], remise: 0, notes: '', statut: 'brouillon', assujetti: s.regimeTva === 'reel', paiements: [], relances: [] };
}

/* ---------- liste ---------- */
export function viewDocs(kind) {
  const list = (kind === 'devis' ? state.devis : state.factures).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.numero || '').localeCompare(a.numero || ''));
  const f = ctx.ui[kind + 'Filtre'] || 'tous'; const q = (ctx.ui.q || '').toLowerCase();
  const st = d => kind === 'devis' ? dStatus(d) : fStatus(d);
  const tabs = kind === 'devis' ? [['tous', 'Tous'], ['brouillon', 'Brouillons'], ['envoye', 'Envoyés'], ['accepte', 'Acceptés']] : [['tous', 'Toutes'], ['attente', 'À encaisser'], ['retard', 'En retard'], ['payee', 'Payées'], ['brouillon', 'Brouillons']];
  const rows = list.filter(d => { const s = st(d); if (f !== 'tous' && !(f === 'attente' ? ['envoyee', 'partielle', 'retard'].includes(s) : s === f)) return false; return !q || ((d.numero || '') + ' ' + nomClient(d.clientId)).toLowerCase().includes(q); });
  const att = state.factures.filter(x => ['envoyee', 'partielle', 'retard'].includes(fStatus(x)));
  const sub = kind === 'devis' ? `${state.devis.filter(d => dStatus(d) === 'envoye').length} en attente de réponse` : `${eur(att.reduce((a, x) => a + reste(x), 0))} à encaisser`;
  return `<div class="head"><div><h1>${kind === 'devis' ? 'Devis' : 'Factures'}</h1><p>${sub}</p></div><button class="btn pri" data-act="newDoc" data-id="${kind}">${icon('plus')}${kind === 'devis' ? 'Devis' : 'Facture'}</button></div>
  <div class="toolbar"><div class="tabs scrollx">${tabs.map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="docFiltre" data-id="${kind}:${k}">${l}</button>`).join('')}</div><input class="search" id="q" type="search" placeholder="Rechercher" value="${esc(ctx.ui.q || '')}" aria-label="Rechercher"></div>
  <div class="list card">${rows.length ? rows.map(d => { const s = st(d); return `<button class="row" data-act="openDoc" data-id="${kind}:${d.id}">
      <span class="rmain"><b>${esc(nomClient(d.clientId))}</b><span class="muted small">${esc(d.numero || 'Brouillon')} · ${fdate(d.date)}${kind === 'facture' && s === 'retard' ? ` · <span style="color:var(--bad)">${joursRetard(d)} j de retard</span>` : ''}</span></span>
      <span class="rside"><b>${eur(kind === 'facture' && ['envoyee', 'partielle', 'retard'].includes(s) ? reste(d) : totals(d).ttc)}</b>${badge((kind === 'devis' ? D_LABEL : F_LABEL)[s])}</span></button>`; }).join('')
    : empty(list.length ? 'Aucun résultat' : kind === 'devis' ? 'Aucun devis' : 'Aucune facture', list.length ? 'Change de filtre ou de recherche.' : kind === 'devis' ? 'Crée un devis, envoie-le, puis transforme-le en facture en un geste.' : 'Les factures sont numérotées à la validation, sans trou, avec toutes les mentions obligatoires.', list.length ? '' : `<button class="btn pri" data-act="newDoc" data-id="${kind}">${icon('plus')}Créer</button>`)}</div>`;
}

/* ---------- éditeur ---------- */
export function editDoc(kind, id, preset) {
  const list = kind === 'devis' ? state.devis : state.factures; const ex = list.find(x => x.id === id);
  if (!ex && !peutCreerDocument()) return ctx.paywall('documents');
  const doc = ex ? JSON.parse(JSON.stringify(ex)) : (preset || newDoc(kind));
  if (ex && kind === 'facture' && ex.statut !== 'brouillon' && !editDoc.ok) return confirmBox(`La facture ${esc(ex.numero)} a déjà été émise. Une facture émise ne devrait plus être modifiée : on émet plutôt un avoir. Modifier quand même ?`, () => { editDoc.ok = true; editDoc(kind, id); editDoc.ok = false; }, 'Modifier');
  const s = S(); const mixte = s.mixte; const tvas = [0, 2.1, 5.5, 10, 20];
  const clientOpts = () => `<option value="">Choisir un client</option>${state.clients.slice().sort((a, b) => a.nom.localeCompare(b.nom)).map(c => `<option value="${c.id}" ${c.id === doc.clientId ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}<option value="__new">+ Nouveau client</option>`;
  const line = (l, i) => `<div class="lcard" data-i="${i}"><div class="lrow"><input data-k="desc" value="${esc(l.desc)}" placeholder="Désignation (ex : création de logo)" aria-label="Désignation"><button class="iconbtn danger" data-del aria-label="Supprimer la ligne">${icon('trash')}</button></div>
    <div class="lgrid"><label>Qté<input data-k="qte" type="number" inputmode="decimal" step="any" value="${l.qte}"></label><label>Prix unit. HT<input data-k="pu" type="number" inputmode="decimal" step="0.01" value="${l.pu}" placeholder="0,00"></label>
    ${mixte ? `<label>Type<select data-k="type"><option value="service" ${l.type !== 'vente' ? 'selected' : ''}>Prestation</option><option value="vente" ${l.type === 'vente' ? 'selected' : ''}>Vente</option></select></label>` : ''}
    ${doc.assujetti ? `<label>TVA<select data-k="tva">${tvas.map(t => `<option value="${t}" ${+l.tva === t ? 'selected' : ''}>${String(t).replace('.', ',')} %</option>`).join('')}</select></label>` : ''}
    <span class="ltot" data-tot>${eur((+l.qte || 0) * (+l.pu || 0))}</span></div></div>`;
  const isDevis = kind === 'devis';
  openModal({ title: ex ? `${isDevis ? 'Devis' : 'Facture'} ${esc(doc.numero || '')}` : isDevis ? 'Nouveau devis' : 'Nouvelle facture', wide: true,
    body: `<div class="fg">
      <div class="field full"><label for="eClient">Client</label><select id="eClient">${clientOpts()}</select></div>
      <div class="fg full" id="eNew" hidden style="grid-template-columns:1fr 1fr;background:var(--surface-2);padding:12px;border-radius:12px"><div class="field full"><label for="ncNom">Nom du client</label><input id="ncNom"></div><div class="field"><label for="ncMail">Email</label><input id="ncMail" type="email" inputmode="email"></div><div class="field"><label for="ncType">Type</label><select id="ncType"><option value="pro">Professionnel</option><option value="particulier">Particulier</option></select></div><div class="row full"><button class="btn pri" id="ncOk">Ajouter</button><button class="btn ghost" id="ncNo">Annuler</button></div></div>
      <div class="field"><label for="eDate">Date</label><input type="date" id="eDate" value="${doc.date}"></div>
      <div class="field"><label for="eEnd">${isDevis ? 'Valable jusqu\'au' : 'Échéance'}</label><input type="date" id="eEnd" value="${isDevis ? doc.expire : doc.echeance}"></div></div>
      <h3 class="sect">Lignes</h3><div id="eLines">${doc.lignes.map(line).join('')}</div>
      <button class="btn block" id="eAdd">${icon('plus')}Ajouter une ligne</button>
      <div class="fg" style="margin-top:16px"><div class="field"><label for="eRem">Remise (%)</label><input type="number" inputmode="decimal" id="eRem" min="0" max="100" step="0.5" value="${doc.remise || 0}"></div>
      <div class="field full"><label for="eNotes">Notes sur le document</label><textarea id="eNotes" rows="3" placeholder="Ex : acompte de 30 % à la commande">${esc(doc.notes)}</textarea></div></div>
      <div class="totals" id="eTot"></div>${!doc.assujetti ? '<p class="small muted">Franchise de TVA : la mention « TVA non applicable, art. 293 B du CGI » est ajoutée automatiquement.</p>' : ''}`,
    foot: `<button class="btn" id="eSave">Enregistrer</button><button class="btn pri" id="eSend">${isDevis ? 'Enregistrer et envoyer' : 'Valider et envoyer'}</button>`,
    mount(b) {
      const box = $('#eLines', b);
      const sync = () => {
        doc.lignes = $$('.lcard', box).map(c => { const g = k => $(`[data-k="${k}"]`, c); const o = doc.lignes[+c.dataset.i] || {}; return { ...o, desc: g('desc').value, qte: +g('qte').value || 0, pu: g('pu').value === '' ? '' : +g('pu').value, type: g('type') ? g('type').value : (o.type || typeParDefaut()), tva: g('tva') ? +g('tva').value : (o.tva ?? 20) }; });
        doc.remise = +$('#eRem', b).value || 0;
        $$('.lcard', box).forEach((c, i) => $('[data-tot]', c).textContent = eur((+doc.lignes[i].qte || 0) * (+doc.lignes[i].pu || 0)));
        const t = totals(doc);
        $('#eTot', b).innerHTML = `${doc.remise ? `<div><span>Sous-total</span><span>${eur(t.brut)}</span></div><div><span>Remise</span><span>−${eur(t.brut - t.ht)}</span></div>` : ''}<div><span>Total HT</span><span>${eur(t.ht)}</span></div>${doc.assujetti ? `<div><span>TVA</span><span>${eur(t.tva)}</span></div>` : ''}<div class="big"><span>${doc.assujetti ? 'Total TTC' : 'Net à payer'}</span><span>${eur(t.ttc)}</span></div>`;
      };
      const redraw = () => { box.innerHTML = doc.lignes.map(line).join(''); sync(); };
      box.addEventListener('input', sync); box.addEventListener('change', sync); $('#eRem', b).oninput = sync;
      box.addEventListener('click', e => { if (e.target.closest('[data-del]')) { sync(); doc.lignes.splice(+e.target.closest('.lcard').dataset.i, 1); if (!doc.lignes.length) doc.lignes.push({ desc: '', type: typeParDefaut(), qte: 1, pu: '', tva: 20 }); redraw(); } });
      $('#eAdd', b).onclick = () => { sync(); doc.lignes.push({ desc: '', type: typeParDefaut(), qte: 1, pu: '', tva: 20 }); redraw(); const ins = $$('[data-k="desc"]', box); ins[ins.length - 1].focus(); };
      const cs = $('#eClient', b), nw = $('#eNew', b);
      cs.onchange = () => { if (cs.value === '__new') { cs.value = doc.clientId; if (!peutCreerClient()) return ctx.paywall('clients'); nw.hidden = false; $('#ncNom', b).focus(); } else doc.clientId = cs.value; };
      $('#ncNo', b).onclick = () => { nw.hidden = true; };
      $('#ncOk', b).onclick = () => { const nom = $('#ncNom', b).value.trim(); if (!nom) return toast('Indique le nom du client'); const c = { id: uid(), nom, email: $('#ncMail', b).value.trim(), type: $('#ncType', b).value, contact: '', tel: '', adresse: '', siret: '', notes: '', creeLe: today() }; state.clients.push(c); save(); doc.clientId = c.id; cs.innerHTML = clientOpts(); nw.hidden = true; toast('Client ajouté'); };
      const persist = () => {
        sync(); doc.clientId = cs.value === '__new' ? '' : cs.value; doc.date = $('#eDate', b).value || today(); doc.notes = $('#eNotes', b).value.trim();
        if (isDevis) doc.expire = $('#eEnd', b).value; else doc.echeance = $('#eEnd', b).value;
        doc.lignes = doc.lignes.filter(l => String(l.desc).trim() || +l.pu).map(l => ({ ...l, pu: +l.pu || 0 }));
        if (!doc.clientId) { toast('Choisis un client'); return false; }
        if (!doc.lignes.length) { toast('Ajoute au moins une ligne'); return false; }
        if (isDevis && !doc.numero) doc.numero = nextNumero('devis');
        const i = list.findIndex(x => x.id === doc.id); if (i >= 0) list[i] = doc; else list.push(doc); save(); return true;
      };
      const liste = () => { closeModal(); const r = isDevis ? 'devis' : 'factures'; if (location.hash.slice(1) !== r) location.hash = r; else ctx.render(); };
      $('#eSave', b).onclick = () => { if (persist()) { liste(); toast('Enregistré'); } };
      $('#eSend', b).onclick = () => { if (persist()) { liste(); setTimeout(() => envoyer(kind, doc.id), 0); } };
      sync();
    } });
}

/* ---------- envoi ---------- */
function message(kind, d, type = 'envoi') {
  const s = S(); const c = client(d.clientId) || {}; const t = totals(d); const sig = [s.proprio, s.nom, s.tel].filter(Boolean).join('\n');
  const bonjour = `Bonjour${c.contact ? ' ' + c.contact : ''},`;
  if (type === 'relance') return { subject: `Rappel – facture ${d.numero}`, text: `${bonjour}\n\nSauf erreur de ma part, la facture n° ${d.numero} du ${fdate(d.date)}, arrivée à échéance le ${fdate(d.echeance)}, reste impayée (${eur(reste(d))}). Vous la trouverez ci-jointe.\n\nMerci de procéder au règlement dès que possible. Si c'est déjà fait, ne tenez pas compte de ce message.\n\nBien cordialement,\n${sig}` };
  if (kind === 'devis') return { subject: `Devis ${d.numero} – ${s.nom}`, text: `${bonjour}\n\nVeuillez trouver ci-joint le devis n° ${d.numero} d'un montant de ${eur(t.ttc)}, valable jusqu'au ${fdate(d.expire)}.\n\nPour l'accepter, il suffit de me le retourner signé ou de répondre à ce message.\n\nBien cordialement,\n${sig}` };
  if (kind === 'avoir') return { subject: `Avoir ${d.numero} – ${s.nom}`, text: `${bonjour}\n\nVeuillez trouver ci-joint l'avoir n° ${d.numero} d'un montant de ${eur(t.ttc)}.\n\nBien cordialement,\n${sig}` };
  return { subject: `Facture ${d.numero} – ${s.nom}`, text: `${bonjour}\n\nVeuillez trouver ci-jointe la facture n° ${d.numero} d'un montant de ${eur(t.ttc)}, payable avant le ${fdate(d.echeance)}.${s.iban ? `\n\nRèglement par virement : IBAN ${s.iban}${s.bic ? ' · BIC ' + s.bic : ''}, référence ${d.numero}.` : ''}\n\nMerci pour votre confiance.\n\nBien cordialement,\n${sig}` };
}
function finaliser(f) { if (f.statut !== 'brouillon') return; f.numero = nextNumero('facture'); f.statut = 'envoyee'; f.valideLe = today(); }
export async function envoyer(kind, id, type = 'envoi') {
  const d = kind === 'devis' ? getD(id) : kind === 'avoir' ? getA(id) : getF(id);
  if (kind === 'facture' && d.statut === 'brouillon') { finaliser(d); save(); toast(`Facture ${d.numero} validée`); }
  if (kind === 'devis' && d.statut === 'brouillon') { d.statut = 'envoye'; d.envoyeLe = today(); save(); }
  if (type === 'relance') { (d.relances = d.relances || []).push({ date: today() }); save(); }
  ctx.render(); const m = message(kind, d, type);
  try { toast('Préparation du PDF…'); const r = await sharePdf(kind, d, m); if (r === 'telecharge') toast('PDF téléchargé'); else if (r === 'apercu') toast('Aperçu : dans l\'app installée, le PDF part par Mail, WhatsApp…'); }
  catch (e) { console.error(e); toast('Le PDF n\'a pas pu être créé, réessaie'); }
}

/* ---------- fiche d'un document ---------- */
export function openDoc(kind, id) {
  const d = kind === 'devis' ? getD(id) : getF(id); if (!d) return; const st = kind === 'devis' ? dStatus(d) : fStatus(d); const t = totals(d);
  const acts = kind === 'devis' ? [
    ['Envoyer', 'share', () => envoyer('devis', id), true],
    !['facture', 'refuse'].includes(st) && ['Transformer en facture', 'receipt', () => convertir(id)],
    ['envoye', 'expire', 'brouillon'].includes(st) && ['Marquer accepté', 'check', () => { d.statut = 'accepte'; save(); ctx.render(); toast('Devis accepté'); }],
    ['envoye', 'expire'].includes(st) && ['Marquer refusé', 'close', () => { d.statut = 'refuse'; save(); ctx.render(); }],
    ['Modifier', 'file', () => editDoc('devis', id)],
    ['Dupliquer', 'plus', () => dupliquer('devis', d)],
    ['Supprimer', 'trash', () => confirmBox(`Supprimer le devis ${esc(d.numero)} ?`, () => { state.devis = state.devis.filter(x => x.id !== id); save(); ctx.render(); }, 'Supprimer', true), false, true],
  ] : [
    [st === 'brouillon' ? 'Valider et envoyer' : 'Renvoyer', 'share', () => envoyer('facture', id), true],
    ['envoyee', 'partielle', 'retard'].includes(st) && ['Paiement reçu', 'check', () => paiement(id), true],
    st === 'retard' && ['Relancer le client', 'mail', () => envoyer('facture', id, 'relance')],
    ['Modifier', 'file', () => editDoc('facture', id)],
    st !== 'brouillon' && st !== 'annulee' && ['Annuler ou rembourser (avoir)', 'undo', () => nouvelAvoir(id)],
    ['Dupliquer en brouillon', 'plus', () => dupliquer('facture', d)],
    (d.paiements || []).length && ['Annuler le dernier paiement', 'undo', () => { d.paiements.pop(); save(); ctx.render(); toast('Paiement retiré'); }],
    ['Supprimer', 'trash', () => confirmBox(st === 'brouillon' ? 'Supprimer ce brouillon ?' : `La facture ${esc(d.numero)} a été émise : la supprimer crée un trou dans la numérotation. Préfère un avoir. Supprimer quand même ?`, () => { state.factures = state.factures.filter(x => x.id !== id); save(); ctx.render(); }, 'Supprimer', true), false, true],
  ];
  openModal({ title: esc(docName(kind, d)), wide: true,
    body: `<div class="docsum"><div>${badge((kind === 'devis' ? D_LABEL : F_LABEL)[st])}<div class="big">${eur(t.ttc)}</div>${kind === 'facture' && ['envoyee', 'partielle', 'retard'].includes(st) ? `<div class="small muted">Reste dû : <b>${eur(reste(d))}</b></div>` : ''}</div></div>
      <div class="actions">${acts.filter(Boolean).map((a, i) => `<button class="btn ${a[3] ? 'pri' : ''} ${a[4] ? 'danger' : ''}" data-a="${i}">${icon(a[1])}${a[0]}</button>`).join('')}</div>
      <iframe class="docframe" title="Aperçu du document"></iframe>`,
    mount(b) { const fr = $('.docframe', b); fr.srcdoc = fullDoc(kind, d); fr.onload = () => { try { fr.style.height = Math.min(fr.contentDocument.documentElement.scrollHeight + 4, 1400) + 'px'; } catch (e) { } };
      const list = acts.filter(Boolean); $$('[data-a]', b).forEach(x => x.onclick = () => { closeModal(); list[+x.dataset.a][2](); }); } });
}
function dupliquer(kind, d) {
  if (!peutCreerDocument()) return ctx.paywall('documents');
  const n = newDoc(kind, d.clientId); Object.assign(n, { lignes: JSON.parse(JSON.stringify(d.lignes)), remise: d.remise, notes: d.notes, assujetti: d.assujetti });
  if (kind === 'devis') n.numero = nextNumero('devis');
  (kind === 'devis' ? state.devis : state.factures).push(n); save(); ctx.render(); editDoc(kind, n.id);
}
function convertir(id) {
  const d = getD(id); const f = newDoc('facture', d.clientId);
  Object.assign(f, { lignes: JSON.parse(JSON.stringify(d.lignes)), remise: d.remise, notes: (d.notes ? d.notes + '\n' : '') + `Selon devis n° ${d.numero} du ${fdate(d.date)}.`, devisId: d.id, assujetti: d.assujetti });
  state.factures.push(f); d.factureId = f.id; d.statut = 'accepte'; save(); ctx.go('factures'); editDoc('facture', f.id);
}
function paiement(id) {
  const f = getF(id); const rst = reste(f);
  openModal({ title: `Paiement · ${esc(f.numero)}`, body: `<div class="fg"><div class="field"><label for="pDate">Date d'encaissement</label><input type="date" id="pDate" value="${today()}"></div>
    <div class="field"><label for="pMt">Montant reçu (€)</label><input type="number" inputmode="decimal" step="0.01" id="pMt" value="${rst}"></div>
    <div class="field full"><label for="pMode">Moyen de paiement</label><select id="pMode">${['Virement', 'Carte bancaire', 'Espèces', 'Chèque', 'Autre'].map(m => `<option>${m}</option>`).join('')}</select></div></div>
    <p class="small muted">Le paiement compte dans ton chiffre d'affaires URSSAF à sa date d'encaissement.</p>`,
    foot: `<button class="btn pri block" id="pOk">Enregistrer le paiement</button>`,
    mount(b) { $('#pOk', b).onclick = () => { const m = +$('#pMt', b).value; if (!(m > 0)) return toast('Montant invalide'); (f.paiements = f.paiements || []).push({ id: uid(), date: $('#pDate', b).value || today(), montant: r2(m), mode: $('#pMode', b).value }); save(); closeModal(); ctx.render(); toast(reste(f) <= 0.004 ? 'Facture payée' : 'Paiement partiel enregistré'); }; } });
}
export function nouvelAvoir(factureId) {
  const f = getF(factureId); const max = r2(totals(f).ttc - credit(f));
  openModal({ title: `Avoir sur ${esc(f.numero)}`, body: `<p class="muted small" style="margin-top:0">Une facture émise ne se supprime pas : l'avoir l'annule en tout ou en partie, avec son propre numéro.</p><div class="fg">
    <div class="field"><label for="aMt">Montant de l'avoir (€)</label><input type="number" inputmode="decimal" step="0.01" id="aMt" value="${max}"></div>
    <div class="field"><label for="aDate">Date</label><input type="date" id="aDate" value="${today()}"></div>
    <div class="field full"><label for="aMotif">Motif</label><select id="aMotif">${['Annulation de la facture', 'Geste commercial', 'Erreur de facturation', 'Retour de marchandise', 'Autre'].map(m => `<option>${m}</option>`).join('')}</select></div>
    <label class="check full"><input type="checkbox" id="aRemb"> Le client a déjà payé : je le rembourse</label></div>`,
    foot: `<button class="btn pri block" id="aOk">Créer l'avoir</button>`,
    mount(b) { $('#aOk', b).onclick = () => { const m = +$('#aMt', b).value; if (!(m > 0)) return toast('Montant invalide'); const rate = f.assujetti ? ((f.lignes[0] || {}).tva || 20) : 0; const ht = r2(m / (1 + rate / 100));
      const a = { id: uid(), numero: nextNumero('avoir'), factureId: f.id, clientId: f.clientId, date: $('#aDate', b).value || today(), lignes: [{ desc: `${$('#aMotif', b).value} · facture ${f.numero}`, qte: 1, pu: ht, tva: rate, type: (f.lignes[0] || {}).type || typeParDefaut() }], remise: 0, assujetti: f.assujetti, motif: $('#aMotif', b).value, rembourse: $('#aRemb', b).checked, rembourseLe: $('#aRemb', b).checked ? ($('#aDate', b).value || today()) : '', mode: $('#aRemb', b).checked ? 'Virement' : '' };
      state.avoirs.push(a); save(); closeModal(); ctx.render(); toast(`Avoir ${a.numero} créé`);
      sheet(`Avoir ${a.numero}`, [{ label: 'Envoyer l\'avoir au client', icon: 'share', run: () => envoyer('avoir', a.id) }, { label: 'Plus tard', icon: 'close', run: () => { } }]); }; } });
}
export function viewAvoirs() {
  const l = state.avoirs.slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="head"><div><h1>Avoirs</h1><p>Créés depuis une facture (fiche de la facture → « Annuler ou rembourser »)</p></div></div>
  <div class="list card">${l.length ? l.map(a => `<button class="row" data-act="avoirMenu" data-id="${a.id}"><span class="rmain"><b>${esc(nomClient(a.clientId))}</b><span class="muted small">${esc(a.numero)} · ${fdate(a.date)} · ${esc(a.motif || '')}</span></span><span class="rside"><b>${eur(totals(a).ttc)}</b>${badge(a.rembourse ? ['Remboursé', 'ok'] : ['Déduit', 'info'])}</span></button>`).join('') : empty('Aucun avoir', 'Un avoir annule tout ou partie d\'une facture déjà émise.')}</div>`;
}
export const num_ = num;
