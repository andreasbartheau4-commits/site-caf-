// Abonnement « Pro » : achats intégrés App Store / Google Play via RevenueCat
import { Capacitor } from '@capacitor/core';
import { Purchases } from '@revenuecat/purchases-capacitor';
import { APP, GRATUIT } from './config.js';
import { state } from './store.js';
import { today } from './util.js';

const PREVIEW_KEY = 'comptoir-apercu-pro';
let pro = false, ready = false, offering = null;
const listeners = new Set();
export const onProChange = fn => listeners.add(fn);
const setPro = v => { const was = pro; pro = !!v; if (was !== pro) listeners.forEach(f => f(pro)); };
export const isPro = () => pro;
export const isNative = () => Capacitor.isNativePlatform();

export async function initBilling() {
  if (!isNative()) { try { setPro(localStorage.getItem(PREVIEW_KEY) === '1'); } catch (e) { setPro(false); } ready = true; return; }
  try {
    const apiKey = Capacitor.getPlatform() === 'ios' ? APP.revenuecatIos : APP.revenuecatAndroid;
    if (/REMPLACER/.test(apiKey)) { console.warn('Clé RevenueCat manquante : abonnements désactivés'); ready = true; return; }
    await Purchases.configure({ apiKey });
    const { customerInfo } = await Purchases.getCustomerInfo(); setPro(!!customerInfo.entitlements.active[APP.entitlement]);
    Purchases.addCustomerInfoUpdateListener(ci => setPro(!!ci.entitlements.active[APP.entitlement]));
    const o = await Purchases.getOfferings(); offering = o.current || null;
  } catch (e) { console.warn('Abonnements indisponibles', e); }
  ready = true;
}
export function packages() {
  if (!offering) return [];
  return (offering.availablePackages || []).map(p => ({ id: p.identifier, type: p.packageType, prix: p.product.priceString, titre: p.packageType === 'ANNUAL' ? 'Annuel' : p.packageType === 'MONTHLY' ? 'Mensuel' : p.product.title, intro: p.product.introPrice ? p.product.introPrice.periodNumberOfUnits + ' ' + (p.product.introPrice.periodUnit === 'DAY' ? 'jours' : p.product.introPrice.periodUnit === 'WEEK' ? 'semaines' : 'mois') + ' offerts' : '', raw: p }));
}
export async function buy(pkg) {
  if (!isNative()) { try { localStorage.setItem(PREVIEW_KEY, '1'); } catch (e) { } setPro(true); return { ok: true, apercu: true }; }
  try { const r = await Purchases.purchasePackage({ aPackage: pkg.raw }); setPro(!!r.customerInfo.entitlements.active[APP.entitlement]); return { ok: pro }; }
  catch (e) { return { ok: false, annule: !!(e && (e.userCancelled || e.code === '1')), err: e }; }
}
export async function restore() {
  if (!isNative()) return { ok: pro };
  try { const r = await Purchases.restorePurchases(); setPro(!!r.customerInfo.entitlements.active[APP.entitlement]); return { ok: pro }; } catch (e) { return { ok: false, err: e }; }
}
export function stopPreview() { try { localStorage.removeItem(PREVIEW_KEY); } catch (e) { } setPro(false); }

// limites de la version gratuite
export function docsCeMois() { const m = today().slice(0, 7); return state.factures.filter(f => (f.creeLe || f.date || '').startsWith(m)).length + state.devis.filter(d => (d.creeLe || d.date || '').startsWith(m)).length; }
export function peutCreerDocument() { return pro || docsCeMois() < GRATUIT.documentsParMois; }
export function peutCreerClient() { return pro || state.clients.length < GRATUIT.clients; }
export const billingReady = () => ready;
