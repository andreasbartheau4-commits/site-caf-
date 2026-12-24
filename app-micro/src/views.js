// Écrans : accueil, clients, dépenses, URSSAF, TVA, revenu net, comptabilité, échéances
import { state, S, save, client, ACTIVITES } from './store.js';
import { totals, reste, fStatus, encaissements, depenses, periods, urssafCalc, tvaCalc, net, tasks, echeances, acreInfo, ACRE_URL, livreRecettes, registreAchats, cotisations } from './calc.js';
import { $, $$, uid, r2, eur, num, esc, today, addDays, daysBetween, fdate, ymd, MONTHS, MS, plural } from './util.js';
import { icon, badge, kpi, empty, toast, openModal, closeModal, confirmBox, formData, field, select } from './ui.js';
import { isPro, peutCreerClient } from './billing.js';
import { ctx } from './ctx.js';
import { APP } from './config.js';

const head = (t, sub, act = '') => `<div class="head"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${act}</div>`;
const yearTabs = () => { const cy = new Date().getFullYear(); return `<div class="tabs">${[cy - 1, cy].map(v => `<button class="${v === ctx.ui.year ? 'on' : ''}" data-act="year" data-id="${v}">${v}</button>`).join('')}</div>`; };
const goAttr = g => `data-act="go" data-id="${esc(g)}"`;

/* ---------- accueil ---------- */
export function viewHome() {
  const s = S(); const now = new Date(); const h = now.getHours(); const m0 = ymd(now.getFullYear(), now.getMonth(), 1);
  const enc = encaissements(m0, today()); const n = net(m0, today()); const ts = tasks();
  const due = state.factures.filter(f => ['envoyee', 'partielle', 'retard'].includes(fStatus(f))); const late = due.filter(f => fStatus(f) === 'retard');
  const yE = encaissements(ymd(now.getFullYear(), 0, 1), today()); const act = ACTIVITES[s.activite] || ACTIVITES.bic;
  const plafond = act.type === 'vente' ? s.plafondVente : s.plafondService; const caY = act.type === 'vente' ? yE.vente : yE.service; const pct = Math.min(100, caY / (plafond || 1) * 100);
  const sem = echeances(today(), addDays(today(), 14));
  return `${head(`${h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour'}${s.proprio ? ' ' + esc(s.proprio.split(' ')[0]) : ''}`, `${now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${ts.length ? plural(ts.length, 'chose à faire', 'choses à faire') : 'tout est à jour'}`)}
  <div class="grid g2x2">
    <button class="card kpi tap" ${goAttr('route:net')}><div class="l">Encaissé en ${MONTHS[now.getMonth()].toLowerCase()}</div><div class="v">${eur(enc.ttc)}</div><div class="s">${eur(n.net)} pour toi après charges</div></button>
    <button class="card kpi tap" ${goAttr('route:factures')}><div class="l">À encaisser</div><div class="v">${eur(due.reduce((a, f) => a + reste(f), 0))}</div><div class="s">${plural(due.length, 'facture', 'factures')}${late.length ? ` · <span style="color:var(--bad)">${late.length} en retard</span>` : ''}</div></button>
    <button class="card kpi tap" ${goAttr('route:urssaf')}><div class="l">À mettre de côté</div><div class="v">${eur(n.aMettre)}</div><div class="s">cotisations${n.imp ? ', impôt' : ''} du mois</div></button>
    <button class="card kpi tap" ${goAttr('route:urssaf')}><div class="l">Plafond ${now.getFullYear()}</div><div class="v">${Math.round(pct)} %</div><div class="bar"><i class="${pct > 90 ? 'bad' : pct > 70 ? 'warn' : ''}" style="width:${pct}%"></i></div></button>
  </div>
  <div class="quick">${[['newDoc', 'facture', 'receipt', 'Facture'], ['newDoc', 'devis', 'file', 'Devis'], ['newDepense', '', 'card', 'Dépense'], ['newClient', '', 'users', 'Client']].map(([a, id, ic, l]) => `<button data-act="${a}" data-id="${id}"><span>${icon(ic)}</span>${l}</button>`).join('')}</div>
  <div class="card"><div class="sec"><h2>À faire</h2></div>${ts.length ? `<div class="list">${ts.map(t => `<button class="row" ${goAttr(t.go)}><span class="dot ${t.kind}"></span><span class="rmain"><b>${esc(t.title)}</b><span class="muted small">${esc(t.sub)}</span></span>${icon('chevron')}</button>`).join('')}</div>` : empty('Rien d\'urgent', 'Les factures en retard, devis à relancer et déclarations apparaîtront ici.')}</div>
  <div class="card" style="margin-top:14px"><div class="sec"><h2>Les 14 prochains jours</h2><button class="link" ${goAttr('route:echeances')}>Tout voir</button></div>${sem.length ? `<div class="list">${sem.slice(0, 6).map(e => `<button class="row" ${goAttr(e.go)}><span class="dot ${e.kind}"></span><span class="rmain"><b class="small">${esc(e.label)}</b><span class="muted small">${fdate(e.date)}</span></span></button>`).join('')}</div>` : empty('Semaine tranquille', 'Aucune échéance dans les 14 prochains jours.')}</div>`;
}

/* ---------- clients ---------- */
export function viewClients() {
  const q = (ctx.ui.q || '').toLowerCase(); const l = state.clients.filter(c => !q || (c.nom + ' ' + (c.email || '')).toLowerCase().includes(q)).sort((a, b) => a.nom.localeCompare(b.nom));
  const ca = c => state.factures.filter(f => f.clientId === c.id && f.statut !== 'brouillon').reduce((x, f) => x + totals(f).ht, 0);
  const du = c => state.factures.filter(f => f.clientId === c.id && ['envoyee', 'partielle', 'retard'].includes(fStatus(f))).reduce((x, f) => x + reste(f), 0);
  return `${head('Clients', plural(state.clients.length, 'client', 'clients'), `<button class="btn pri" data-act="newClient">${icon('plus')}Client</button>`)}
  <div class="toolbar"><input class="search" id="q" type="search" placeholder="Rechercher un client" value="${esc(ctx.ui.q || '')}" aria-label="Rechercher"></div>
  <div class="list card">${l.length ? l.map(c => `<button class="row" data-act="ficheClient" data-id="${c.id}"><span class="av">${esc((c.nom[0] || '?').toUpperCase())}</span><span class="rmain"><b>${esc(c.nom)}</b><span class="muted small">${esc(c.email || c.tel || (c.type === 'particulier' ? 'Particulier' : 'Professionnel'))}</span></span><span class="rside"><b>${eur(ca(c))}</b>${du(c) ? `<span class="small" style="color:var(--warn)">${eur(du(c))} dû</span>` : ''}</span></button>`).join('') : empty(state.clients.length ? 'Aucun résultat' : 'Aucun client', 'Ajoute tes clients pour leur faire des devis et des factures en quelques secondes.', state.clients.length ? '' : `<button class="btn pri" data-act="newClient">${icon('plus')}Client</button>`)}</div>`;
}
export function editClient(id) {
  const ex = client(id); if (!ex && !peutCreerClient()) return ctx.paywall('clients');
  const c = ex || { id: uid(), nom: '', type: 'pro', contact: '', email: '', tel: '', adresse: '', siret: '', notes: '', creeLe: today() };
  openModal({ title: ex ? 'Modifier le client' : 'Nouveau client', body: `<div class="fg">${field('nom', 'Nom ou raison sociale', c.nom, 'text', 'full')}${select('type', 'Type', c.type, [['pro', 'Professionnel'], ['particulier', 'Particulier']])}${field('contact', 'Interlocuteur', c.contact)}${field('email', 'Email', c.email, 'email')}${field('tel', 'Téléphone', c.tel, 'tel')}${field('siret', 'SIRET (professionnel)', c.siret)}
    <div class="field full"><label for="f_adresse">Adresse</label><textarea id="f_adresse" name="adresse" rows="2">${esc(c.adresse)}</textarea></div><div class="field full"><label for="f_notes">Notes</label><textarea id="f_notes" name="notes" rows="2">${esc(c.notes)}</textarea></div></div>`,
    foot: `${ex ? '<button class="btn danger" data-del>Supprimer</button>' : ''}<button class="btn pri" data-ok>Enregistrer</button>`,
    mount(b) { const del = $('[data-del]', b); if (del) del.onclick = () => { if (state.factures.some(f => f.clientId === c.id) || state.devis.some(d => d.clientId === c.id)) return toast('Ce client a des documents : impossible de le supprimer'); confirmBox(`Supprimer ${esc(c.nom)} ?`, () => { state.clients = state.clients.filter(x => x.id !== c.id); save(); closeModal(); ctx.render(); }, 'Supprimer', true); };
      $('[data-ok]', b).onclick = () => { const v = formData(b); if (!v.nom) return toast('Le nom est obligatoire'); Object.assign(c, v); if (!ex) state.clients.push(c); save(); closeModal(); ctx.render(); toast('Client enregistré'); }; } });
}
export function ficheClient(id) {
  const c = client(id); const docs = [...state.devis.filter(d => d.clientId === id).map(d => ['devis', d]), ...state.factures.filter(f => f.clientId === id).map(f => ['facture', f])].sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  openModal({ title: esc(c.nom), body: `<p class="muted small" style="margin-top:0">${[c.contact, c.email, c.tel].filter(Boolean).map(esc).join(' · ') || (c.type === 'particulier' ? 'Particulier' : 'Professionnel')}</p>
    <div class="list">${docs.length ? docs.map(([k, d]) => `<button class="row" data-act="openDoc" data-id="${k}:${d.id}"><span class="rmain"><b>${k === 'devis' ? 'Devis' : 'Facture'} ${esc(d.numero || 'brouillon')}</b><span class="muted small">${fdate(d.date)}</span></span><span class="rside"><b>${eur(totals(d).ttc)}</b></span></button>`).join('') : empty('Aucun document', '')}</div>`,
    foot: `<button class="btn" data-x="edit">Modifier</button><button class="btn" data-x="devis">Devis</button><button class="btn pri" data-x="facture">Facture</button>`,
    mount(b) { $$('[data-x]', b).forEach(x => x.onclick = () => { closeModal(); x.dataset.x === 'edit' ? editClient(id) : ctx.newDoc(x.dataset.x, id); }); } });
}

/* ---------- dépenses ---------- */
export const CATS = ['Marchandises', 'Matériel', 'Logiciels et abonnements', 'Téléphone et internet', 'Déplacements', 'Repas', 'Formation', 'Assurance', 'Banque', 'Publicité', 'Loyer', 'Autre'];
export function viewDepenses() {
  const l = state.depenses.slice().sort((a, b) => b.date.localeCompare(a.date)); const y = String(new Date().getFullYear());
  const tot = l.filter(d => d.date.startsWith(y)).reduce((x, d) => x + (+d.ttc || 0), 0); let lastM = '';
  return `${head('Dépenses', `${eur(tot)} en ${y}${l.some(d => !d.justif) ? ` · <span style="color:var(--warn)">${l.filter(d => !d.justif).length} sans justificatif</span>` : ''}`, `<button class="btn pri" data-act="newDepense">${icon('plus')}Dépense</button>`)}
  <div class="list card">${l.length ? l.map(d => { const m = d.date.slice(0, 7); const h = m !== lastM ? `<div class="lhead">${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}</div>` : ''; lastM = m;
    return h + `<button class="row" data-act="newDepense" data-id="${d.id}"><span class="rmain"><b>${esc(d.libelle || d.categorie)}</b><span class="muted small">${fdate(d.date)} · ${esc(d.categorie)}${d.fournisseur ? ' · ' + esc(d.fournisseur) : ''}</span></span><span class="rside"><b>${eur(d.ttc)}</b>${d.justif ? '' : '<span class="small" style="color:var(--warn)">justificatif ?</span>'}</span></button>`; }).join('')
    : empty('Aucune dépense', 'Note tes achats et frais : tu connais ta vraie rentabilité et ton registre des achats se remplit tout seul.', `<button class="btn pri" data-act="newDepense">${icon('plus')}Dépense</button>`)}</div>`;
}
export function editDepense(id) {
  const ex = state.depenses.find(x => x.id === id); const d = ex || { id: uid(), date: today(), fournisseur: '', libelle: '', categorie: 'Autre', ttc: '', tva: 0, paye: true, justif: false };
  const reel = S().regimeTva === 'reel';
  openModal({ title: ex ? 'Modifier la dépense' : 'Nouvelle dépense', body: `<div class="fg">${field('ttc', 'Montant TTC (€)', d.ttc, 'number')}${field('date', 'Date', d.date, 'date')}${field('libelle', 'Libellé', d.libelle, 'text', 'full')}${field('fournisseur', 'Fournisseur', d.fournisseur)}${select('categorie', 'Catégorie', d.categorie, CATS.map(c => [c, c]))}${reel ? field('tva', 'Dont TVA (€)', d.tva, 'number') : ''}
    <label class="check full"><input type="checkbox" name="justif" ${d.justif ? 'checked' : ''}> J'ai gardé le justificatif (facture, ticket)</label></div>`,
    foot: `${ex ? '<button class="btn danger" data-del>Supprimer</button>' : ''}<button class="btn pri" data-ok>Enregistrer</button>`,
    mount(b) { const del = $('[data-del]', b); if (del) del.onclick = () => confirmBox('Supprimer cette dépense ?', () => { state.depenses = state.depenses.filter(x => x.id !== d.id); save(); closeModal(); ctx.render(); }, 'Supprimer', true);
      $('[data-ok]', b).onclick = () => { const v = formData(b); if (!(v.ttc > 0)) return toast('Indique le montant'); v.tva = +v.tva || 0; Object.assign(d, v); if (!ex) state.depenses.push(d); save(); closeModal(); ctx.render(); toast('Dépense enregistrée'); }; } });
}

/* ---------- URSSAF ---------- */
function acreCard() {
  const s = S(); const a = acreInfo(); const st = s.acreStatut; const L = { '': ['Non demandée', 'mut'], a_demander: ['À demander', 'bad'], demandee: ['En attente', 'warn'], accordee: ['Accordée', 'ok'], refusee: ['Refusée', 'mut'] }[st] || ['Non demandée', 'mut'];
  const info = !st ? 'Cotisations réduites au démarrage pour les moins de 26 ans, les demandeurs d\'emploi, les bénéficiaires du RSA… À demander dans les 60 jours après ton début d\'activité.'
    : !s.acreDebut ? 'Indique ta date de début d\'activité (sur ton justificatif d\'immatriculation) : elle fixe le délai et la durée de l\'ACRE.'
    : st === 'a_demander' ? `À demander avant le <b>${fdate(a.limite)}</b>. Réduction de ${a.reduc} % jusqu'au ${fdate(a.fin)}.`
    : st === 'demandee' ? `Demandée${s.acreDemandeLe ? ' le ' + fdate(s.acreDemandeLe) : ''}. Sans réponse sous un mois, elle est accordée.`
    : st === 'accordee' ? `Cotisations réduites de ${a.reduc} % jusqu'au ${fdate(a.fin)}. Les montants ci-dessous en tiennent compte.` : 'Les taux normaux s\'appliquent.';
  return `<div class="card" style="margin-bottom:14px"><div class="sec"><h2>ACRE ${badge(L)}</h2><button class="link" data-act="acreEdit">Modifier</button></div><p class="small" style="margin:0 0 10px">${info}</p>
    <div class="row">${st === 'a_demander' || !st ? `<a class="btn sm" href="${ACRE_URL}" target="_blank" rel="noopener">Comment la demander</a>` : ''}${st === 'a_demander' ? '<button class="btn sm pri" data-act="acreSet" data-id="demandee">J\'ai envoyé ma demande</button>' : ''}${st === 'demandee' ? '<button class="btn sm pri" data-act="acreSet" data-id="accordee">Elle est accordée</button><button class="btn sm" data-act="acreSet" data-id="refusee">Refusée</button>' : ''}</div></div>`;
}
export function acreEdit() { const s = S();
  openModal({ title: 'ACRE', body: `<div class="fg">${select('acreStatut', 'Statut', s.acreStatut, [['', 'Non concerné'], ['a_demander', 'À demander'], ['demandee', 'Demandée'], ['accordee', 'Accordée'], ['refusee', 'Refusée']])}${field('acreDebut', 'Date de début d\'activité', s.acreDebut, 'date')}${field('acreDemandeLe', 'Demande envoyée le', s.acreDemandeLe, 'date')}</div>`,
    foot: '<button class="btn pri block" data-ok>Enregistrer</button>', mount(b) { $('[data-ok]', b).onclick = () => { Object.assign(state.settings, formData(b)); save(); closeModal(); ctx.render(); toast('ACRE enregistrée'); }; } }); }
export function viewUrssaf() {
  const s = S(); const y = ctx.ui.year; const ps = periods(y, s.urssafPeriode, 'urssaf').map(p => ({ p, c: urssafCalc(p) }));
  const tot = ps.reduce((a, { c }) => ({ ca: a.ca + c.ca, t: a.t + c.total }), { ca: 0, t: 0 });
  return `${head('URSSAF', `Déclaration ${s.urssafPeriode === 'mensuel' ? 'mensuelle' : 'trimestrielle'} de ton chiffre d'affaires encaissé`, yearTabs())}
  ${acreCard()}<div class="grid g2x2" style="margin-bottom:14px">${kpi(`CA encaissé ${y}`, eur(tot.ca))}${kpi(`À payer ${y}`, eur(tot.t), tot.ca ? Math.round(tot.t / tot.ca * 1000) / 10 + ' % du CA' : '')}</div>
  <div class="list card">${ps.map(({ p, c }) => { const d = state.declarations[p.key]; const fut = p.from > today(); const cur = p.from <= today() && p.to >= today(); const late = !d && !fut && !cur && p.due < today();
    return `<div class="row static"><span class="rmain"><b>${p.label}${cur ? ' <span class="muted small">en cours</span>' : ''}</b><span class="muted small">CA ${eur(c.ca)} · à payer ${eur(c.total)} · avant le ${fdate(p.due)}</span></span><span class="rside">${fut || cur ? '' : d ? `<button class="badge b-ok" data-act="undecl" data-id="${p.key}">Déclarée</button>` : `<button class="btn sm ${late ? 'pri' : ''}" data-act="decl" data-id="${p.key}">Déclarée ?</button>`}</span></div>`; }).join('')}</div>
  <p class="small muted">Taux : ventes ${num(s.tauxVente)} %, prestations ${num(s.tauxService)} %${s.vl ? ' + versement libératoire' : ''}. Déclare sur autoentrepreneur.urssaf.fr. Taux modifiables dans les réglages.</p>`;
}

/* ---------- TVA ---------- */
export function viewTva() {
  const s = S(); const y = ctx.ui.year; const e = encaissements(ymd(y, 0, 1), ymd(y, 11, 31));
  if (s.regimeTva === 'franchise') {
    const bar = (l, v, m) => { const p = Math.min(100, v / (m || 1) * 100); return `<div style="margin:12px 0"><div class="sec" style="margin:0"><span class="small">${l}</span><span class="small muted">${eur(v)} / ${eur(m)}</span></div><div class="bar"><i class="${p > 90 ? 'bad' : p > 70 ? 'warn' : ''}" style="width:${p}%"></i></div></div>`; };
    return `${head('TVA', 'Franchise en base : tu ne factures pas la TVA', yearTabs())}<div class="card"><p style="margin-top:0">Tes documents portent la mention « TVA non applicable, art. 293 B du CGI ». Surveille les seuils : au-delà, tu deviens redevable de la TVA.</p>${bar('Ventes', e.vente, s.seuilTvaVente)}${bar('Prestations', e.service, s.seuilTvaService)}</div>`;
  }
  const ps = periods(y, 'mensuel', 'tva').map(p => ({ p, c: tvaCalc(p) }));
  return `${head('TVA', 'Assujetti : TVA collectée moins TVA déductible', yearTabs())}<div class="list card">${ps.filter(({ p }) => p.from <= today()).map(({ p, c }) => { const d = state.declarations[p.key];
    return `<div class="row static"><span class="rmain"><b>${p.label}</b><span class="muted small">Collectée ${eur(c.coll)} · déductible ${eur(c.ded)} · avant le ${fdate(p.due)}</span></span><span class="rside"><b>${eur(c.net)}</b>${p.to < today() ? (d ? `<button class="badge b-ok" data-act="undecl" data-id="${p.key}">Déclarée</button>` : `<button class="btn sm" data-act="decl" data-id="${p.key}">Déclarée ?</button>`) : ''}</span></div>`; }).join('')}</div>`;
}

/* ---------- revenu net ---------- */
export function viewNet() {
  const y = ctx.ui.year; const cy = new Date().getFullYear(); const last = y === cy ? new Date().getMonth() : 11;
  const ms = [...Array(last + 1)].map((_, m) => ({ m, ...net(ymd(y, m, 1), ymd(y, m + 1, 0)) })); const yr = net(ymd(y, 0, 1), ymd(y, 11, 31));
  const first = ms.findIndex(x => x.enc || x.dep); const done = (y === cy ? ms.slice(0, -1) : ms).slice(Math.max(0, first)); const moy = done.length ? done.reduce((a, x) => a + x.net, 0) / done.length : (ms[0] || {}).net || 0;
  const hi = Math.max(1, ...ms.map(x => x.net)), lo = Math.min(0, ...ms.map(x => x.net)); const W = 340, H = 140, bw = W / 12; const Y = v => 6 + (hi - v) / (hi - lo || 1) * (H - 12);
  const svg = `<svg viewBox="0 0 ${W} ${H + 16}" width="100%" class="chart" role="img" aria-label="Revenu net par mois"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/>${ms.map(x => `<rect x="${x.m * bw + bw * .18}" y="${Math.min(Y(x.net), Y(0))}" width="${bw * .64}" height="${Math.max(1, Math.abs(Y(x.net) - Y(0)))}" rx="3" fill="${x.net >= 0 ? 'var(--ok)' : 'var(--bad)'}"><title>${MONTHS[x.m]} : ${eur(x.net)}</title></rect>`).join('')}${MS.map((l, i) => `<text x="${i * bw + bw / 2}" y="${H + 12}" text-anchor="middle">${l[0]}</text>`).join('')}</svg>`;
  return `${head('Ce qui me reste', 'Ton revenu après dépenses, cotisations et impôt', yearTabs())}
  <div class="grid g2x2" style="margin-bottom:14px">${kpi(y === cy ? 'Depuis janvier' : `En ${y}`, eur(yr.net), `sur ${eur(yr.enc)} encaissés`, yr.net < 0 ? 'var(--bad)' : 'var(--ok)')}${kpi('Moyenne par mois', eur(moy), S().objectifMois ? `objectif ${eur(S().objectifMois)}` : '')}</div>
  <div class="card" style="margin-bottom:14px">${svg}</div>
  <div class="list card">${ms.slice().reverse().map(x => `<div class="row static"><span class="rmain"><b>${MONTHS[x.m]}</b><span class="muted small">Encaissé ${eur(x.enc)} · dépenses ${eur(x.dep)} · cotisations ${eur(x.cot)}${x.imp ? ' · impôt ' + eur(x.imp) : ''}</span></span><span class="rside"><b style="color:${x.net >= 0 ? 'var(--ok)' : 'var(--bad)'}">${eur(x.net)}</b></span></div>`).join('')}</div>`;
}

/* ---------- comptabilité ---------- */
export function viewCompta() {
  const y = ctx.ui.year; const tab = ctx.ui.cpTab || 'recettes'; const rec = livreRecettes(y), ach = registreAchats(y);
  const body = tab === 'recettes' ? (rec.length ? rec.map(r => `<div class="row static"><span class="rmain"><b>${esc(r.client)}</b><span class="muted small">${fdate(r.date)} · ${esc(r.piece)} · ${esc(r.mode)}</span></span><span class="rside"><b style="color:${r.montant < 0 ? 'var(--bad)' : 'inherit'}">${eur(r.montant)}</b></span></div>`).join('') + `<div class="row static total"><span class="rmain"><b>Total ${y}</b></span><span class="rside"><b>${eur(rec.reduce((a, r) => a + r.montant, 0))}</b></span></div>` : empty('Aucune recette', 'Chaque paiement reçu s\'inscrit ici, dans l\'ordre.'))
    : (ach.length ? ach.map(d => `<div class="row static"><span class="rmain"><b>${esc(d.libelle || d.categorie)}</b><span class="muted small">${fdate(d.date)} · ${esc(d.fournisseur || '—')} · ${esc(d.categorie)}</span></span><span class="rside"><b>${eur(d.ttc)}</b></span></div>`).join('') + `<div class="row static total"><span class="rmain"><b>Total ${y}</b></span><span class="rside"><b>${eur(ach.reduce((a, d) => a + (+d.ttc || 0), 0))}</b></span></div>` : empty('Aucun achat', 'Tes dépenses s\'inscrivent ici automatiquement.'));
  return `${head('Comptabilité', 'Tes registres obligatoires, remplis automatiquement', yearTabs())}
  <div class="toolbar"><div class="tabs"><button class="${tab === 'recettes' ? 'on' : ''}" data-act="cpTab" data-id="recettes">Livre des recettes</button><button class="${tab === 'achats' ? 'on' : ''}" data-act="cpTab" data-id="achats">Registre des achats</button></div><button class="btn sm" data-act="exportCsv" data-id="${tab}">${isPro() ? '' : icon('lock')}${icon('download')}Exporter</button></div>
  <div class="list card">${body}</div>`;
}

/* ---------- échéances ---------- */
export function viewEcheances() {
  const ev = echeances(addDays(today(), -60), addDays(today(), 120)); let lastM = '';
  return `${head('Échéances', 'Paiements attendus, déclarations et dates limites')}<div class="list card">${ev.length ? ev.map(e => { const m = e.date.slice(0, 7); const h = m !== lastM ? `<div class="lhead">${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}</div>` : ''; lastM = m;
    return h + `<button class="row" ${goAttr(e.go)}><span class="dot ${e.kind}"></span><span class="rmain"><b class="small">${esc(e.label)}</b><span class="muted small">${fdate(e.date)}${e.date < today() ? ' · dépassée' : ''}</span></span>${icon('chevron')}</button>`; }).join('') : empty('Rien de prévu', 'Tes échéances apparaîtront ici.')}</div>`;
}
export { cotisations };
