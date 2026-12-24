// Réglages de publication : à compléter avant d'envoyer l'app sur les stores (voir PUBLIER.md)
export const APP = {
  nom: 'Comptoir',
  accroche: 'La gestion simple des micro-entrepreneurs',
  // Clés publiques RevenueCat (tableau de bord RevenueCat → Project settings → API keys)
  revenuecatIos: 'appl_REMPLACER_PAR_TA_CLE',
  revenuecatAndroid: 'goog_REMPLACER_PAR_TA_CLE',
  entitlement: 'pro', // identifiant du droit « Pro » créé dans RevenueCat
  // Prix affichés si les offres des stores ne sont pas encore chargées (les vrais prix viennent des stores)
  prixMois: '4,99 €', prixAn: '39,99 €', essaiJours: 14,
  // Pages obligatoires pour Apple et Google (héberge-les, par exemple sur ton site)
  urlConfidentialite: 'https://www.example.com/confidentialite',
  urlConditions: 'https://www.example.com/conditions',
  emailSupport: 'support@example.com',
};
// Version gratuite : limites (la version Pro est illimitée)
export const GRATUIT = { documentsParMois: 5, clients: 10 };
