// Réglages, accueil des nouveaux utilisateurs, abonnement Pro, menu « Plus », données d'exemple
import { state, S, save, ACTIVITES, applyActivite, replaceState, resetState, typeParDefaut } from './store.js';
import { $, $$, uid, r2, esc, today, addDays, ymd } from './util.js';
import { icon, toast, openModal, closeModal, confirmBox, formData, field, select } from './ui.js';
import { isPro, isNative, packages, buy, restore, stopPreview, docsCeMois } from './billing.js';
import { APP, GRATUIT } from './config.js';
import { nextNumero } from './calc.js';
import { ctx } from './ctx.js';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/* ---------- abonnement ---------- */
const AVANTAGES = [['receipt', 'Factures et devis illimités', `La version gratuite est limitée à ${GRATUIT.documentsParMois} documents par mois`], ['users', 'Clients illimités', `au lieu de ${GRATUIT.clients}`], ['star', 'Ton logo sur tes documents', 'sans la mention « créé avec »'], ['download', 'Exports comptables', 'livre des recettes et registre des achats pour ton comptable']];
export function paywall(raison = '') {
  const pk = packages(); const msg = { documents: `Tu as créé ${docsCeMois()} documents ce mois-ci : la version gratuite en permet ${GRATUIT.documentsParMois}.`, clients: `La version gratuite permet ${GRATUIT.clients} clients.`, logo: 'Le logo sur les documents fait partie de la version Pro.', export: 'Les exports comptables font partie de la version Pro.' }[raison] || '';
  const offres = pk.length ? pk.map((p, i) => `<button class="offer ${p.type === 'ANNUAL' ? 'best' : ''}" data-pk="${i}"><span><b>${esc(p.titre)}</b>${p.intro ? `<span class="small">${esc(p.intro)}</span>` : ''}</span><b>${esc(p.prix)}</b>${p.type === 'ANNUAL' ? '<span class="tag">le plus avantageux</span>' : ''}</button>`).join('')
    : `<button class="offer best" data-pk="an"><span><b>Annuel</b><span class="small">${APP.essaiJours} jours offerts</span></span><b>${APP.prixAn} / an</b><span class="tag">le plus avantageux</span></button><button class="offer" data-pk="mois"><span><b>Mensuel</b><span class="small">${APP.essaiJours} jours offerts</span></span><b>${APP.prixMois} / mois</b></button>`;
  openModal({ title: `${APP.nom} Pro`, body: `<div class="pw"><div class="pwicon">${icon('star')}</div><h2>Passe à la version Pro</h2>${msg ? `<p class="muted">${msg}</p>` : '<p class="muted">Tout ce qu\'il faut pour gérer ta micro-entreprise, sans limite.</p>'}
    <ul class="perks">${AVANTAGES.map(([ic, t, s]) => `<li>${icon(ic)}<span><b>${t}</b><span class="small muted">${s}</span></span></li>`).join('')}</ul>
    <div class="offers">${offres}</div>
    ${isNative() ? '' : '<p class="small note">Aperçu web : l\'achat est simulé. Dans l\'app installée, le paiement passe par l\'App Store ou Google Play.</p>'}
    <p class="small muted legal">Abonnement renouvelé automatiquement, résiliable à tout moment dans les réglages de ton compte App Store ou Google Play. <a href="${APP.urlConditions}" target="_blank" rel="noopener">Conditions d'utilisation</a> · <a href="${APP.urlConfidentialite}" target="_blank" rel="noopener">Confidentialité</a></p>
    <button class="link" data-restore>Restaurer mes achats</button></div>`,
    mount(b) {
      $$('[data-pk]', b).forEach(x => x.onclick = async () => { const p = pk.length ? pk[+x.dataset.pk] : { id: x.dataset.pk }; x.disabled = true; const r = await buy(p); x.disabled = false; if (r.ok) { closeModal(); ctx.render(); toast(r.apercu ? 'Version Pro activée (aperçu)' : 'Bienvenue dans la version Pro !'); } else if (!r.annule) toast(pk.length ? 'L\'achat n\'a pas abouti' : 'Offres indisponibles pour le moment'); });
      $('[data-restore]', b).onclick = async () => { const r = await restore(); toast(r.ok ? 'Achats restaurés : version Pro active' : 'Aucun abonnement trouvé'); if (r.ok) { closeModal(); ctx.render(); } };
    } });
}

/* ---------- menu « Plus » ---------- */
export const MORE = [['devis', 'Devis', 'file'], ['avoirs', 'Avoirs', 'undo'], ['urssaf', 'URSSAF et ACRE', 'landmark'], ['tva', 'TVA', 'percent'], ['net', 'Ce qui me reste', 'wallet'], ['compta', 'Comptabilité', 'book'], ['echeances', 'Échéances', 'calendar'], ['reglages', 'Réglages', 'settings']];
export function viewPlus() {
  return `<div class="head"><div><h1>Plus</h1></div></div>
  ${isPro() ? '' : `<button class="card probanner" data-act="paywall">${icon('star')}<span><b>Passe à ${APP.nom} Pro</b><span class="small">Documents et clients illimités, logo, exports</span></span>${icon('chevron')}</button>`}
  <div class="list card">${MORE.map(([k, l, ic]) => `<a class="row" href="#${k}"><span class="ico">${icon(ic)}</span><span class="rmain"><b>${l}</b></span>${icon('chevron')}</a>`).join('')}</div>`;
}

/* ---------- réglages ---------- */
export function viewReglages() {
  const s = S();
  return `<div class="head"><div><h1>Réglages</h1></div></div>
  <div class="card" style="margin-bottom:14px"><div class="sec"><h2>Abonnement</h2></div>${isPro() ? `<p style="margin:0">Version <b>Pro</b> active.${isNative() ? ' Gère ou résilie ton abonnement dans les réglages de ton compte App Store ou Google Play.' : ''}</p>${isNative() ? '' : '<button class="link" data-act="stopPreview">Revenir à la version gratuite (aperçu)</button>'}` : `<p style="margin:0 0 10px">Version gratuite : ${docsCeMois()} / ${GRATUIT.documentsParMois} documents ce mois-ci.</p><button class="btn pri" data-act="paywall">${icon('star')}Passer à Pro</button>`}</div>
  <form class="card" id="setForm" style="margin-bottom:14px"><div class="sec"><h2>Mon entreprise</h2></div>
    <div class="logobox"><div class="logoprev">${s.logo ? `<img src="${s.logo}" alt="Logo">` : icon('star')}</div><div><b class="small">Logo</b><div class="row"><label class="btn sm">${isPro() ? '' : icon('lock')}Choisir une image<input type="file" accept="image/*" id="logoIn" hidden></label>${s.logo ? '<button type="button" class="btn sm ghost" data-act="logoDel">Retirer</button>' : ''}</div></div></div>
    <div class="fg">${field('nom', 'Nom commercial', s.nom, 'text', 'full')}${field('proprio', 'Prénom et nom', s.proprio)}${field('siret', 'SIRET', s.siret)}${field('activiteDesc', 'Activité (sous ton nom)', s.activiteDesc, 'text', 'full')}${field('adresse', 'Adresse', s.adresse, 'text', 'full')}${field('cp', 'Code postal', s.cp)}${field('ville', 'Ville', s.ville)}${field('email', 'Email', s.email, 'email')}${field('tel', 'Téléphone', s.tel, 'tel')}${field('iban', 'IBAN', s.iban, 'text', 'full')}${field('bic', 'BIC', s.bic)}</div>
    <div class="sec" style="margin-top:18px"><h2>Activité et fiscalité</h2></div>
    <div class="fg">${select('activite', 'Activité principale', s.activite, Object.entries(ACTIVITES).map(([k, a]) => [k, a.nom]), 'full')}<label class="check full"><input type="checkbox" name="mixte" ${s.mixte ? 'checked' : ''}> Je fais aussi de la vente de marchandises (activité mixte)</label>
    ${select('regimeTva', 'TVA', s.regimeTva, [['franchise', 'Franchise (pas de TVA)'], ['reel', 'Assujetti à la TVA']])}${select('urssafPeriode', 'Déclaration URSSAF', s.urssafPeriode, [['trimestriel', 'Trimestrielle'], ['mensuel', 'Mensuelle']])}
    ${field('tauxVente', 'Cotisations ventes (%)', s.tauxVente, 'number')}${field('tauxService', 'Cotisations prestations (%)', s.tauxService, 'number')}
    <label class="check full"><input type="checkbox" name="vl" ${s.vl ? 'checked' : ''}> Versement libératoire de l'impôt</label>${field('tauxIR', 'Sinon, taux d\'impôt estimé (%)', s.tauxIR, 'number')}${field('objectifMois', 'Objectif de revenu par mois (€)', s.objectifMois, 'number')}</div>
    <div class="sec" style="margin-top:18px"><h2>Documents</h2></div>
    <div class="fg">${field('delaiPaiement', 'Délai de paiement (jours)', s.delaiPaiement, 'number')}${field('validiteDevis', 'Validité des devis (jours)', s.validiteDevis, 'number')}${field('prefixFacture', 'Préfixe des factures', s.prefixFacture)}${field('prefixDevis', 'Préfixe des devis', s.prefixDevis)}${field('mentions', 'Mention en bas de page', s.mentions, 'text', 'full')}${select('theme', 'Apparence', s.theme, [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']])}</div>
    <button class="btn pri block" type="submit" style="margin-top:16px">Enregistrer</button></form>
  <div class="card" style="margin-bottom:14px"><div class="sec"><h2>Sauvegarde</h2></div><p class="small muted" style="margin-top:0">Tes données sont enregistrées sur ce téléphone. Exporte une sauvegarde de temps en temps et garde-la en lieu sûr.</p>
    <div class="row"><button class="btn" data-act="backup">${icon('share')}Exporter une sauvegarde</button><label class="btn">${icon('download')}Importer<input type="file" accept="application/json,.json" id="restoreIn" hidden></label></div></div>
  <div class="card"><div class="sec"><h2>À propos</h2></div><div class="list"><a class="row" href="${APP.urlConfidentialite}" target="_blank" rel="noopener"><span class="rmain"><b>Politique de confidentialité</b></span>${icon('chevron')}</a><a class="row" href="${APP.urlConditions}" target="_blank" rel="noopener"><span class="rmain"><b>Conditions d'utilisation</b></span>${icon('chevron')}</a><a class="row" href="mailto:${APP.emailSupport}"><span class="rmain"><b>Contacter le support</b></span>${icon('chevron')}</a></div>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-act="demo">Charger des données d'exemple</button><button class="btn sm danger" data-act="reset">Tout effacer</button></div></div>`;
}
export function bindReglages() {
  const f = $('#setForm'); if (!f) return;
  f.onsubmit = e => { e.preventDefault(); const v = formData(f); const actChanged = v.activite !== S().activite || v.mixte !== S().mixte; const keep = { tauxVente: v.tauxVente, tauxService: v.tauxService };
    Object.assign(state.settings, v); if (actChanged) applyActivite(v.activite, v.mixte); else Object.assign(state.settings, keep); save(); ctx.render(); toast('Réglages enregistrés'); };
  const li = $('#logoIn'); if (li) li.onchange = () => { if (!isPro()) { li.value = ''; return paywall('logo'); } const file = li.files[0]; if (!file) return; const img = new Image(); const rd = new FileReader();
    rd.onload = () => { img.onload = () => { const k = Math.min(1, 400 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); state.settings.logo = c.toDataURL('image/png'); save(); ctx.render(); toast('Logo ajouté'); }; img.src = rd.result; }; rd.readAsDataURL(file); };
  const ri = $('#restoreIn'); if (ri) ri.onchange = () => { const file = ri.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(rd.result); if (!d.settings || !Array.isArray(d.factures)) throw 0; confirmBox('Remplacer toutes les données de l\'app par cette sauvegarde ?', () => { replaceState(d); ctx.render(); toast('Sauvegarde importée'); }, 'Importer'); } catch (e) { toast('Ce fichier n\'est pas une sauvegarde valide'); } }; rd.readAsText(file); };
}
export async function backup() {
  const name = `sauvegarde-${APP.nom.toLowerCase()}-${today()}.json`; const json = JSON.stringify(state, null, 1);
  if (Capacitor.isNativePlatform()) { const w = await Filesystem.writeFile({ path: name, data: btoa(unescape(encodeURIComponent(json))), directory: Directory.Cache }); await Share.share({ title: name, files: [w.uri], dialogTitle: 'Enregistrer la sauvegarde' }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500); toast('Sauvegarde téléchargée');
}
export function reset() { confirmBox('Effacer <b>toutes</b> tes données (clients, factures, dépenses…) ? Exporte une sauvegarde avant si besoin.', () => { resetState(); ctx.render(); toast('Données effacées'); }, 'Tout effacer', true); }

/* ---------- premier lancement ---------- */
export function onboarding() {
  let step = 0; const s = S(); const data = { activite: s.activite, mixte: s.mixte, regimeTva: s.regimeTva, urssafPeriode: s.urssafPeriode, acre: 'non' };
  const root = $('#app'); root.innerHTML = `<div class="onb" id="onb"></div>`;
  const draw = () => {
    const steps = [
      () => `<div class="onbhero"><div class="logoapp">${icon('receipt')}</div><h1>${APP.nom}</h1><p>${APP.accroche}. Factures, devis, URSSAF, ACRE, revenu net : tout au même endroit, sur ton téléphone.</p></div>
        <button class="btn pri block" data-next>Commencer</button><button class="btn ghost block" data-demo>Essayer avec des exemples</button>`,
      () => `<h2>Que fais-tu ?</h2><p class="muted">Ça règle tes taux de cotisations URSSAF.</p><div class="choices">${Object.entries(ACTIVITES).map(([k, a]) => `<button class="choice ${data.activite === k ? 'on' : ''}" data-act-c="${k}"><b>${a.court}</b><span class="small muted">${a.nom} · ${String(a.taux).replace('.', ',')} %</span></button>`).join('')}</div>
        <label class="check"><input type="checkbox" id="oMixte" ${data.mixte ? 'checked' : ''}> Je vends aussi des marchandises</label><button class="btn pri block" data-next>Continuer</button>`,
      () => `<h2>Ton entreprise</h2><p class="muted">Ces informations apparaissent sur tes factures. Tu pourras les compléter plus tard.</p><div class="fg" id="oEnt">${field('nom', 'Nom commercial', s.nom, 'text', 'full')}${field('proprio', 'Prénom et nom', s.proprio, 'text', 'full')}${field('siret', 'SIRET', s.siret, 'text', 'full')}${field('email', 'Email', s.email, 'email', 'full')}</div><button class="btn pri block" data-next>Continuer</button>`,
      () => `<h2>Dernières questions</h2><div class="fg" id="oFis">${select('regimeTva', 'TVA', data.regimeTva, [['franchise', 'Je ne facture pas la TVA (franchise)'], ['reel', 'Je facture la TVA']], 'full')}${select('urssafPeriode', 'Je déclare mon chiffre d\'affaires', data.urssafPeriode, [['trimestriel', 'Tous les trimestres'], ['mensuel', 'Tous les mois']], 'full')}
        ${select('acre', 'As-tu droit à l\'ACRE ? (moins de 26 ans, demandeur d\'emploi, RSA…)', data.acre, [['non', 'Non ou je ne sais pas'], ['a_demander', 'Oui, je dois la demander'], ['demandee', 'Oui, je l\'ai demandée'], ['accordee', 'Oui, elle est accordée']], 'full')}${field('acreDebut', 'Date de début d\'activité', s.acreDebut, 'date', 'full')}</div><button class="btn pri block" data-next>C'est parti</button>`,
    ];
    $('#onb').innerHTML = `<div class="onbcard">${step ? `<div class="dots">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>` : ''}${steps[step]()}</div>`;
    const b = $('#onb');
    $$('[data-act-c]', b).forEach(x => x.onclick = () => { data.activite = x.dataset.actC; draw(); });
    const nx = $('[data-next]', b); if (nx) nx.onclick = () => {
      if (step === 1) data.mixte = $('#oMixte', b).checked;
      if (step === 2) Object.assign(state.settings, formData($('#oEnt', b)));
      if (step === 3) { const v = formData($('#oFis', b)); Object.assign(state.settings, { regimeTva: v.regimeTva, urssafPeriode: v.urssafPeriode, acreStatut: v.acre === 'non' ? '' : v.acre, acreDebut: v.acreDebut }); applyActivite(data.activite, data.mixte); state.settings.onboarded = true; save(); ctx.go('home'); return; }
      step++; draw();
    };
    const dm = $('[data-demo]', b); if (dm) dm.onclick = () => { demoData(); ctx.go('home'); };
  };
  draw();
}

/* ---------- données d'exemple ---------- */
export function demoData() {
  const t = today(); const D = n => addDays(t, n); const y = new Date().getFullYear(); const mo = new Date().getMonth();
  replaceState({ settings: { ...S(), onboarded: true, nom: 'Studio Lumen', proprio: 'Camille Martin', activiteDesc: 'Graphisme et identité visuelle', adresse: '12 rue des Lilas', cp: '44000', ville: 'Nantes', siret: '000 000 000 00000', email: 'contact@studio-lumen.fr', tel: '06 00 00 00 00', iban: 'FR76 0000 0000 0000 0000 0000 000', activite: 'bnc', acreStatut: 'accordee', acreDebut: ymd(y, Math.max(0, mo - 4), 3) }, clients: [], devis: [], factures: [], avoirs: [], depenses: [], declarations: {} });
  applyActivite('bnc', false);
  const C = (nom, type, contact, email) => { const c = { id: uid(), nom, type, contact, email, tel: '', adresse: type === 'pro' ? '3 quai de la Fosse\n44000 Nantes' : '', siret: '', notes: '', creeLe: D(-150) }; state.clients.push(c); return c.id; };
  const c1 = C('Boulangerie Le Fournil', 'pro', 'M. Leroy', 'contact@fournil-exemple.fr'), c2 = C('Agence Horizon', 'pro', 'Sophie Laurent', 'sophie@horizon-exemple.fr'), c3 = C('Julie Bernard', 'particulier', '', 'julie@exemple.fr');
  const L = (desc, qte, pu) => ({ desc, qte, pu, type: 'service', tva: 20 });
  const F = (cid, date, lignes, payLe) => { const f = { id: uid(), numero: '', clientId: cid, date, creeLe: date, echeance: addDays(date, 30), lignes, remise: 0, notes: '', statut: 'envoyee', assujetti: false, paiements: [], relances: [] }; f.numero = nextNumero('facture'); if (payLe) f.paiements.push({ id: uid(), date: payLe, montant: lignes.reduce((a, l) => a + l.qte * l.pu, 0), mode: 'Virement' }); state.factures.push(f); return f; };
  for (let m = Math.max(0, mo - 4); m < mo; m++) { F(m % 2 ? c1 : c2, ymd(y, m, 6), [L('Création graphique', 1, 650 + m * 40)], ymd(y, m, 24)); if (m % 2) F(c3, ymd(y, m, 15), [L('Faire-part de mariage', 1, 280)], ymd(y, m, 28)); }
  F(c2, D(-40), [L('Refonte de logo', 1, 900), L('Charte graphique', 1, 450)], null);
  F(c1, D(-6), [L('Affiches A3', 20, 6.5)], null);
  state.devis.push({ id: uid(), numero: nextNumero('devis'), clientId: c2, date: D(-9), creeLe: D(-9), expire: D(21), lignes: [L('Site vitrine (maquettes)', 1, 1800)], remise: 0, notes: '', statut: 'envoye', envoyeLe: D(-9), assujetti: false });
  for (let m = Math.max(0, mo - 4); m <= mo; m++) { state.depenses.push({ id: uid(), date: ymd(y, m, 4), fournisseur: 'Adobe', libelle: 'Abonnement logiciels', categorie: 'Logiciels et abonnements', ttc: 71.99, tva: 0, paye: true, justif: true }); state.depenses.push({ id: uid(), date: ymd(y, m, 10), fournisseur: 'Opérateur', libelle: 'Forfait mobile', categorie: 'Téléphone et internet', ttc: 19.99, tva: 0, paye: true, justif: m !== mo }); }
  save(); toast('Données d\'exemple chargées');
}
export const _t = typeParDefaut; export const _r = r2;
