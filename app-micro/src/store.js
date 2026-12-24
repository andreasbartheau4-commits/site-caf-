// Données de l'app : tout est enregistré sur l'appareil (Preferences en natif, localStorage sur le web)
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const KEY = 'comptoir-data-v1';

// Activités et taux 2026 (modifiables dans les réglages)
export const ACTIVITES = {
  vente: { nom: 'Vente de marchandises', court: 'Vente', taux: 12.3, vl: 1, abatt: 71, plafond: 188700, seuilTva: 85000, type: 'vente' },
  bic: { nom: 'Prestations de services commerciales ou artisanales (BIC)', court: 'Services BIC', taux: 21.2, vl: 1.7, abatt: 50, plafond: 77700, seuilTva: 37500, type: 'service' },
  bnc: { nom: 'Prestations de services libérales (BNC)', court: 'Libéral BNC', taux: 25.6, vl: 2.2, abatt: 34, plafond: 77700, seuilTva: 37500, type: 'service' },
  cipav: { nom: 'Profession libérale réglementée (Cipav)', court: 'Libéral Cipav', taux: 23.2, vl: 2.2, abatt: 34, plafond: 77700, seuilTva: 37500, type: 'service' },
};

export const DEFAULT_SETTINGS = {
  onboarded: false,
  nom: '', proprio: '', activiteDesc: '', adresse: '', cp: '', ville: '', siret: '', email: '', tel: '', site: '', iban: '', bic: '', logo: '',
  activite: 'bic', mixte: false, // mixte : ventes et prestations
  regimeTva: 'franchise', tvaIntra: '', urssafPeriode: 'trimestriel', vl: false,
  tauxVente: 12.3, tauxService: 21.2, tauxVlVente: 1, tauxVlService: 1.7, tauxIR: 0,
  plafondVente: 188700, plafondService: 77700, seuilTvaVente: 85000, seuilTvaService: 37500,
  acreStatut: '', acreDebut: '', acreDemandeLe: '',
  prefixDevis: 'D', prefixFacture: 'F', prefixAvoir: 'AV', delaiPaiement: 30, validiteDevis: 30,
  tauxPenalites: "trois fois le taux d'intérêt légal", mentions: '', objectifMois: 0, theme: 'auto',
};

const blank = () => ({ v: 1, settings: { ...DEFAULT_SETTINGS }, clients: [], devis: [], factures: [], avoirs: [], depenses: [], declarations: {} });
export let state = blank();
export const S = () => state.settings;

export async function load() {
  try {
    let raw = null;
    if (Capacitor.isNativePlatform()) raw = (await Preferences.get({ key: KEY })).value;
    else { try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; } }
    if (raw) { const d = JSON.parse(raw); const b = blank(); state = { ...b, ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) } }; }
  } catch (e) { state = blank(); }
  return state;
}
let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const raw = JSON.stringify(state);
    try { if (Capacitor.isNativePlatform()) await Preferences.set({ key: KEY, value: raw }); else localStorage.setItem(KEY, raw); } catch (e) { console.warn('Enregistrement impossible', e); }
  }, 150);
}
export function replaceState(d) { const b = blank(); state = { ...b, ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) } }; save(); }
export function resetState() { state = blank(); save(); }

// applique les taux de l'activité choisie
export function applyActivite(key, mixte) {
  const a = ACTIVITES[key] || ACTIVITES.bic; const s = state.settings;
  s.activite = key; s.mixte = !!mixte;
  if (a.type === 'vente') { s.tauxVente = a.taux; s.tauxVlVente = a.vl; s.plafondVente = a.plafond; s.seuilTvaVente = a.seuilTva; }
  else { s.tauxService = a.taux; s.tauxVlService = a.vl; s.plafondService = a.plafond; s.seuilTvaService = a.seuilTva; }
  if (mixte) { s.tauxVente = ACTIVITES.vente.taux; s.tauxVlVente = ACTIVITES.vente.vl; if (a.type === 'vente') { s.tauxService = ACTIVITES.bic.taux; s.tauxVlService = ACTIVITES.bic.vl; } }
}
export const typeParDefaut = () => (ACTIVITES[S().activite] || ACTIVITES.bic).type;
export const client = id => state.clients.find(c => c.id === id);
