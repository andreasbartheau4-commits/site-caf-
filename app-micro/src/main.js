// Point d'entrée : navigation, barre d'onglets, actions
import './style.css';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { load, state, S, save } from './store.js';
import { $, $$, esc } from './util.js';
import { icon, toast, closeAllModals } from './ui.js';
import { ctx } from './ctx.js';
import { initBilling, onProChange, isPro, stopPreview } from './billing.js';
import { viewDocs, editDoc, openDoc, newDoc, viewAvoirs, getA, envoyer } from './docs.js';
import { viewHome, viewClients, editClient, ficheClient, viewDepenses, editDepense, viewUrssaf, viewTva, viewNet, viewCompta, viewEcheances, acreEdit } from './views.js';
import { viewPlus, viewReglages, bindReglages, paywall, onboarding, backup, reset, demoData, MORE } from './screens.js';
import { livreRecettes, registreAchats, totals } from './calc.js';
import { sheet, confirmBox } from './ui.js';
import { today } from './util.js';
import { APP } from './config.js';

const TABS = [['home', 'Accueil', 'home'], ['factures', 'Factures', 'receipt'], ['clients', 'Clients', 'users'], ['depenses', 'Dépenses', 'card'], ['plus', 'Plus', 'grid']];
const ROUTES = { home: viewHome, factures: () => viewDocs('facture'), devis: () => viewDocs('devis'), avoirs: viewAvoirs, clients: viewClients, depenses: viewDepenses, urssaf: viewUrssaf, tva: viewTva, net: viewNet, compta: viewCompta, echeances: viewEcheances, plus: viewPlus, reglages: viewReglages };
const SUBS = new Set(MORE.map(m => m[0]));
const route = () => { const r = location.hash.slice(1).split('?')[0]; return ROUTES[r] ? r : 'home'; };

function shell() {
  $('#app').innerHTML = `<aside class="side"><div class="brand"><span class="logoapp sm">${icon('receipt')}</span><b>${APP.nom}</b>${isPro() ? '<span class="pro">PRO</span>' : ''}</div>
    <nav>${[...TABS.slice(0, 4), ...MORE].map(([k, l, ic]) => `<a href="#${k}" data-r="${k}">${icon(ic)}<span>${l}</span></a>`).join('')}</nav>
    ${isPro() ? '' : `<button class="card probanner sm" data-act="paywall">${icon('star')}<span><b>Passer à Pro</b></span></button>`}</aside>
  <main id="view" tabindex="-1"></main>
  <nav class="tabbar" aria-label="Navigation">${TABS.map(([k, l, ic]) => `<a href="#${k}" data-r="${k}">${icon(ic)}<span>${l}</span></a>`).join('')}</nav>`;
}
function render() {
  if (!S().onboarded) return onboarding();
  if (!$('#view')) shell();
  const r = route(); const v = $('#view');
  const back = SUBS.has(r) && r !== 'plus' ? `<a class="backlink" href="#plus">${icon('back')}Plus</a>` : '';
  v.innerHTML = back + ROUTES[r]();
  $$('[data-r]').forEach(a => { const k = a.dataset.r; a.classList.toggle('on', k === r || (k === 'plus' && SUBS.has(r))); });
  if (r === 'reglages') bindReglages();
  const q = $('#q', v); if (q) { q.oninput = () => { ctx.ui.q = q.value; const pos = q.selectionStart; render(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(pos, pos); }; }
  applyTheme();
}
function go(target) {
  closeAllModals();
  if (target.startsWith('route:')) target = target.slice(6);
  if (target.startsWith('facture:')) { location.hash = 'factures'; return setTimeout(() => openDoc('facture', target.slice(8)), 30); }
  if (target.startsWith('devis:')) { location.hash = 'devis'; return setTimeout(() => openDoc('devis', target.slice(6)), 30); }
  if (location.hash.slice(1) === target) render(); else location.hash = target;
}
function applyTheme() { const t = S().theme; const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.classList.toggle('dark', dark); }

Object.assign(ctx, { render, go, paywall, newDoc: (kind, clientId) => editDoc(kind, null, newDoc(kind, clientId)) });

function csv(rows, name) {
  const s = rows.map(r => r.map(c => { const v = String(c ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n');
  const blob = new Blob(['\ufeff' + s], { type: 'text/csv;charset=utf-8' }); const file = new File([blob], name, { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: name }).catch(() => { });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500); toast('Export téléchargé');
}
const fmt = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
const ACT = {
  go: id => go(id), year: id => { ctx.ui.year = +id; render(); }, paywall: () => paywall(), stopPreview: () => { stopPreview(); render(); },
  newDoc: id => ctx.newDoc(id), openDoc: id => { const [k, i] = id.split(':'); openDoc(k, i); }, docFiltre: id => { const [k, f] = id.split(':'); ctx.ui[k + 'Filtre'] = f; render(); },
  newClient: () => editClient(), ficheClient: id => ficheClient(id), newDepense: id => editDepense(id),
  avoirMenu: id => { const a = getA(id); sheet(`Avoir ${a.numero}`, [{ label: 'Envoyer au client', icon: 'share', run: () => envoyer('avoir', id) }, !a.rembourse && { label: 'Marquer remboursé', icon: 'check', run: () => { a.rembourse = true; a.rembourseLe = today(); save(); render(); } }, { label: 'Supprimer', icon: 'trash', danger: true, run: () => confirmBox(`Supprimer l'avoir ${a.numero} ?`, () => { state.avoirs = state.avoirs.filter(x => x.id !== id); save(); render(); }, 'Supprimer', true) }]); },
  decl: id => { state.declarations[id] = { le: today() }; save(); render(); toast('Déclaration notée'); }, undecl: id => { delete state.declarations[id]; save(); render(); },
  acreEdit: () => acreEdit(), acreSet: id => { state.settings.acreStatut = id; if (id === 'demandee') state.settings.acreDemandeLe = today(); save(); render(); },
  cpTab: id => { ctx.ui.cpTab = id; render(); },
  exportCsv: id => { if (!isPro()) return paywall('export'); const y = ctx.ui.year;
    if (id === 'recettes') csv([['Date', 'Pièce', 'Client', 'Nature', 'Montant', 'Mode de règlement'], ...livreRecettes(y).map(r => [r.date, r.piece, r.client, r.nature, fmt(r.montant), r.mode])], `livre-des-recettes-${y}.csv`);
    else csv([['Date', 'Fournisseur', 'Libellé', 'Catégorie', 'Montant TTC', 'TVA', 'Justificatif'], ...registreAchats(y).map(d => [d.date, d.fournisseur, d.libelle, d.categorie, fmt(+d.ttc || 0), fmt(+d.tva || 0), d.justif ? 'oui' : 'non'])], `registre-des-achats-${y}.csv`); },
  logoDel: () => { state.settings.logo = ''; save(); render(); }, backup: () => backup(), reset: () => reset(), demo: () => confirmBox('Remplacer tes données par des données d\'exemple ?', () => { demoData(); render(); }, 'Charger'),
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.closest('.modal') && !el.closest('.modal').contains(el)) return; const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); closeAllModalsIfInModal(el); fn(el.dataset.id || ''); } });
function closeAllModalsIfInModal(el) { if (el.closest('.modal') && ['go', 'openDoc', 'newDoc'].includes(el.dataset.act)) closeAllModals(); }
window.addEventListener('hashchange', () => { ctx.ui.q = ''; render(); const v = $('#view'); if (v) { v.scrollTop = 0; window.scrollTo(0, 0); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
onProChange(() => { $('#app').innerHTML = ''; render(); });

// bouton retour Android : ferme la fenêtre ouverte, sinon revient en arrière, sinon quitte
if (Capacitor.getPlatform() === 'android') CapApp.addListener('backButton', () => {
  if (document.querySelector('.modal')) return closeModalTop();
  const r = route(); if (r === 'home' || !S().onboarded) return CapApp.exitApp();
  location.hash = SUBS.has(r) ? 'plus' : 'home';
});
function closeModalTop() { const ms = document.querySelectorAll('.modal'); const m = ms[ms.length - 1]; const x = m && m.querySelector('[data-close]'); if (x) x.click(); }

(async () => {
  document.documentElement.classList.toggle('native', Capacitor.isNativePlatform());
  await load(); await initBilling(); render();
  if (new URLSearchParams(location.search).has('demo') && !state.factures.length) { demoData(); render(); }
})();
