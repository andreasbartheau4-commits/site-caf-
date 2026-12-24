# Comptoir : mettre l'app sur l'App Store et Google Play

Comptoir est une application de gestion pour micro-entrepreneurs.
Elle couvre les devis, les factures, les avoirs, les clients et les dépenses.
Elle suit l'URSSAF, l'ACRE, la TVA, ce qu'il te reste et la comptabilité.
L'abonnement « Pro » est géré par les achats intégrés d'Apple et de Google, via RevenueCat.

Le code est prêt et les projets natifs sont générés :

- `ios/` pour Xcode ;
- `android/` pour Android Studio.

Il te reste les étapes qui demandent **tes comptes** et **ta signature**.

> Le nom « Comptoir » est provisoire.
> Avant de publier, vérifie qu'il est libre sur l'App Store, sur Google Play et sur [data.inpi.fr](https://data.inpi.fr).
> Pour changer le nom, modifie `src/config.js` (`nom`), `capacitor.config.json` (`appName`) et `index.html`.

---

## 0. Ce qu'il te faut

| | Prix | Pour |
|---|---|---|
| Compte **Apple Developer** | 99 $ / an | publier sur l'App Store |
| Compte **Google Play Console** | 25 $, une seule fois | publier sur Google Play |
| Un **Mac** avec Xcode (gratuit) | — | compiler la version iPhone (obligatoire) |
| Android Studio (gratuit, Mac ou PC) | — | compiler la version Android |
| Compte **RevenueCat** | gratuit jusqu'à 2 500 $ de revenus par mois | gérer les abonnements des deux stores |
| Node.js 18 ou plus récent | — | construire l'app |

Si tu n'as pas de Mac, deux solutions :

- louer un Mac en ligne, par exemple MacinCloud ;
- utiliser un service de compilation dans le cloud, par exemple Ionic Appflow ou Codemagic.

Côté statut :

- en micro-entreprise, tu peux t'inscrire chez Apple comme **particulier**, ou comme **organisation** avec un numéro D-U-N-S, gratuit ;
- Google demande une vérification d'identité, et une adresse publique pour les comptes qui vendent.

**Commission des stores :** 15 % pour les petits développeurs (moins de 1 M$ par an), via le *Small Business Program* chez Apple. Chez Google, c'est 15 % sur les abonnements.

## 1. Installer et tester sur ton ordinateur

```bash
cd app-micro
npm install
npm run dev        # ouvre l'app dans le navigateur (http://localhost:5173)
```

- Ajoute `?demo` à l'adresse pour charger des données d'exemple.
- Sur le web, l'achat « Pro » est simulé. Le vrai paiement ne fonctionne que dans l'app installée.

## 2. Créer les abonnements dans les stores

Crée les **mêmes deux produits** dans les deux stores :

| Identifiant produit | Durée | Prix conseillé | Essai |
|---|---|---|---|
| `comptoir_pro_mensuel` | 1 mois | 4,99 € | 14 jours offerts |
| `comptoir_pro_annuel` | 1 an | 39,99 € | 14 jours offerts |

### App Store Connect (appstoreconnect.apple.com)

1. Va dans **Apps**, puis **+**, puis **Nouvelle app**. Remplis les champs :
   - plateforme : iOS ;
   - nom ;
   - langue : français ;
   - identifiant de bundle : `fr.comptoir.app`. Crée-le d'abord dans *Certificates, Identifiers & Profiles* : il doit être identique à `appId` dans `capacitor.config.json`.
2. Dans l'app, ouvre **Abonnements** et crée un groupe « Pro ». Ajoute les deux produits ci-dessus. Pour chacun, renseigne :
   - le prix ;
   - le nom affiché ;
   - la description ;
   - une capture de l'écran d'abonnement (exigée pour la vérification).
3. Ajoute l'**offre de lancement** : essai gratuit de 2 semaines.
4. Va dans **Accords, taxes et transactions**. Signe l'accord *Paid Apps* et remplis ta banque et tes informations fiscales. **Sans ça, les achats ne marchent pas.**
5. Va dans **Utilisateurs et accès**, puis **Clés**, puis **Achats intégrés**. Crée une clé (fichier .p8) pour RevenueCat.

### Google Play Console (play.google.com/console)

1. **Créer une application** : nom, langue français, application, gratuite.
2. Envoie d'abord une première version, même en test interne (voir l'étape 5). Google ne permet de créer des abonnements qu'une fois qu'une version contenant la bibliothèque de facturation a été envoyée.
3. Va dans **Monétiser**, puis **Produits**, puis **Abonnements**. Crée les deux produits.
   - Pour chacun, crée un *forfait de base* : mensuel pour l'un, annuel pour l'autre.
   - Ajoute une *offre* d'essai gratuit de 14 jours.
4. Va dans **Configuration**, puis **Profil de paiement**, et remplis-le.
5. Dans Google Cloud, crée un **compte de service** pour RevenueCat. Suis le guide RevenueCat « Google Play service credentials ».

## 3. Configurer RevenueCat (app.revenuecat.com)

1. Crée un projet « Comptoir ».
2. Ajoute deux apps :
   - **App Store** : identifiant de bundle `fr.comptoir.app` et clé .p8 ;
   - **Play Store** : nom de package `fr.comptoir.app` et JSON du compte de service.
3. Va dans **Products** et importe les 4 produits (2 par store).
4. Va dans **Entitlements** et crée un droit avec l'identifiant **`pro`**. Rattache-lui les 4 produits.
5. Va dans **Offerings**. L'offre `default` doit être *Current*. Ajoute deux *packages* :
   - **Monthly**, avec les deux produits mensuels ;
   - **Annual**, avec les deux produits annuels.
6. Va dans **Project settings**, puis **API keys**. Copie les **clés publiques** :
   - celle qui commence par `appl_` ;
   - celle qui commence par `goog_`.
7. Colle-les dans **`src/config.js`** :

```js
revenuecatIos: 'appl_xxxxxxxxxxxxxxxx',
revenuecatAndroid: 'goog_xxxxxxxxxxxxxxxx',
```

Dans le même fichier, renseigne aussi :

- `urlConfidentialite` et `urlConditions` (voir l'étape 4) ;
- `emailSupport`.

Côté application, c'est tout :

- l'écran d'abonnement affiche automatiquement les vrais prix des stores ;
- l'essai gratuit s'affiche lui aussi automatiquement ;
- le bouton « Restaurer mes achats » est déjà en place (obligatoire chez Apple).

## 4. Pages obligatoires : confidentialité et conditions

Deux modèles sont prêts dans `public/legal/` :

- `confidentialite.html` ;
- `conditions.html`.

Remplace les `[CROCHETS]` par :

- ton nom ;
- ton SIRET ;
- ton adresse ;
- ton email ;
- la date.

Ensuite, mets ces pages en ligne. Par exemple :

- sur ton site, à l'adresse `maisonbartheau.com/comptoir/confidentialite.html` ;
- ou via GitHub Pages.

Indique enfin les deux adresses à trois endroits :

- dans `src/config.js` ;
- dans App Store Connect ;
- dans la Play Console.

Les données de l'app restent sur le téléphone, ce qui simplifie les questionnaires :

- **Apple, section « Confidentialité de l'app » :** déclare « Achats » (historique d'achats, via RevenueCat), non lié à l'identité et sans suivi publicitaire. Rien d'autre n'est collecté.
- **Google, section « Sécurité des données » :** déclare « Achats intégrés, historique des achats », chiffré en transit, et non partagé à des fins publicitaires.

## 5. Compiler et envoyer

Après chaque modification du code :

```bash
npm run build && npx cap sync
```

### iPhone (sur Mac)

```bash
cd app-micro
npm install
cd ios/App && pod install && cd ../..   # première fois (sudo gem install cocoapods si besoin)
npm run ios                              # ouvre Xcode
```

Dans Xcode :

1. Choisis la cible **App**, puis l'onglet **Signing & Capabilities**.
2. Choisis ton **Team**, c'est-à-dire ton compte Apple.
3. Clique sur **+ Capability** et ajoute **In-App Purchase**.
4. Dans l'onglet **General**, règle les versions :
   - *Version* : `1.0.0` ;
   - *Build* : `1`. Incrémente-le à chaque envoi.
5. Teste sur ton iPhone, branché en USB : choisis-le en haut, puis ▶︎.
   - Pour tester l'achat sans payer, crée un testeur *Sandbox* dans App Store Connect, puis **Utilisateurs et accès**.
6. Choisis **Product**, puis **Archive**, puis **Distribute App**, puis **App Store Connect**. La version arrive dans **TestFlight**. Tu peux l'installer sur ton iPhone pour la tester.
7. Dans App Store Connect, remplis la fiche :
   - les captures d'écran (iPhone 6,7" et 6,5") ;
   - la description et les mots-clés ;
   - la catégorie : **Finance** ou **Économie et entreprise** ;
   - l'âge : 4+.
8. Choisis le build, attache les abonnements à la version, puis clique sur **Soumettre pour vérification**. Compte 24 à 48 h en général.

### Android

```bash
npm run android                          # ouvre Android Studio
```

1. Laisse Gradle se synchroniser. Teste ensuite sur ton téléphone, en mode développeur et branché en USB, avec ▶︎.
2. Règle les versions dans `android/app/build.gradle` :
   - `versionCode 1`, à incrémenter à chaque envoi ;
   - `versionName "1.0.0"`.
3. Choisis **Build**, puis **Generate Signed App Bundle / APK**, puis **Android App Bundle**.
   - Crée une **clé de signature** (fichier .jks).
   - **Garde-la précieusement, avec son mot de passe.**
4. Dans la Play Console, va dans **Tests**, puis **Test interne**, puis **Créer une version**. Envoie le fichier `.aab`.
5. Les nouveaux comptes personnels Google doivent faire un **test fermé avec 12 testeurs pendant 14 jours** avant de pouvoir publier en production. Prévois-le.
6. Remplis la fiche du Play Store :
   - icône 512 px (fichier `resources/icon.png`) ;
   - bannière 1024×500 ;
   - captures d'écran ;
   - descriptions ;
   - questionnaire de classification ;
   - sécurité des données ;
   - public cible.
7. Va dans **Production**, puis **Créer une version**, puis **Envoyer pour examen**.

## 6. Textes prêts à copier pour les fiches

**Sous-titre (30 caractères) :** Factures, URSSAF et ACRE

**Description courte (Google, 80 caractères) :** Devis, factures, URSSAF, ACRE et revenu net : la gestion simple des micro-entrepreneurs.

**Description :**

> Comptoir, c'est la gestion de ta micro-entreprise dans ta poche.
>
> • Devis et factures conformes en 30 secondes : numérotation automatique, mentions légales, TVA ou franchise (art. 293 B), PDF prêt à envoyer par mail ou WhatsApp.
> • Paiements et relances : vois qui te doit quoi, relance en un geste, enregistre les paiements partiels.
> • Avoirs : annule ou rembourse une facture proprement.
> • URSSAF : ton chiffre d'affaires encaissé et tes cotisations, calculés pour chaque mois ou trimestre, avec les dates limites.
> • ACRE : délai de demande, durée et réduction appliquée automatiquement à tes cotisations.
> • Ce qui me reste : ton vrai revenu, après dépenses, cotisations et impôt.
> • TVA : suivi des seuils de franchise ou calcul de la TVA à reverser.
> • Comptabilité : livre des recettes et registre des achats remplis tout seuls, exportables pour ton comptable.
> • Échéances : paiements attendus, déclarations, dates limites.
>
> Tes données restent sur ton téléphone. Pas de compte à créer, pas de publicité.
>
> Version gratuite : 5 documents par mois et 10 clients. Comptoir Pro : documents et clients illimités, ton logo sur tes documents, exports comptables.

**Mots-clés (Apple, 100 caractères) :** facture,devis,auto-entrepreneur,micro-entreprise,urssaf,acre,comptabilité,freelance,tva,gestion

**Captures d'écran :**

1. Lance `npm run dev`.
2. Ouvre `http://localhost:5173/?demo` dans Chrome, en mode appareil iPhone 15 Pro Max.
3. Capture ces écrans :
   - Accueil ;
   - Factures ;
   - une facture ouverte ;
   - URSSAF ;
   - Ce qui me reste ;
   - l'écran Pro.

## 7. Points vérifiés par Apple et Google (déjà gérés dans l'app)

- Le bouton « Restaurer mes achats » est présent sur l'écran d'abonnement.
- Le prix, la durée et le renouvellement automatique sont indiqués, avec les liens vers les conditions et la confidentialité, juste à côté des boutons d'achat.
- La résiliation est expliquée dans les réglages de l'app.
- L'app fonctionne sans compte et hors connexion. Aucune donnée personnelle ne quitte le téléphone.
- Aucun lien vers un paiement extérieur : tout passe par les achats intégrés.
- iOS : les permissions photo et appareil photo sont justifiées en français, pour l'ajout du logo.
- Android : le bouton retour ferme les fenêtres ouvertes avant de quitter l'app.

## 8. Structure du code

```
app-micro/
  index.html              point d'entrée
  src/config.js           ⇦ nom de l'app, clés RevenueCat, prix affichés, liens légaux, limites gratuites
  src/main.js             navigation, actions
  src/store.js            données (enregistrées sur l'appareil), taux URSSAF par activité
  src/calc.js             calculs : totaux, encaissements, cotisations + ACRE, TVA, revenu net, registres
  src/docs.js             devis, factures, avoirs, paiements, relances
  src/pdf.js              mise en page des documents et PDF A4, partage
  src/billing.js          abonnement Pro (RevenueCat) et limites de la version gratuite
  src/views.js            accueil, clients, dépenses, URSSAF, TVA, revenu net, comptabilité, échéances
  src/screens.js          réglages, premier lancement, écran Pro, données d'exemple
  src/style.css           design (clair et sombre)
  public/legal/           modèles de politique de confidentialité et de conditions
  resources/              icône et écran de démarrage (régénérer : npx @capacitor/assets generate)
  ios/  android/          projets natifs Xcode et Android Studio
```

Taux 2026 utilisés par défaut. Ils restent modifiables dans les réglages de l'app.

- 12,3 % pour les ventes ;
- 21,2 % pour les prestations BIC ;
- 25,6 % pour les prestations BNC ;
- 23,2 % pour la Cipav.

**Pour aller plus loin, idées pour les versions suivantes :**

- sauvegarde dans iCloud ou Google Drive ;
- signature électronique des devis ;
- facturation électronique : obligatoire en réception pour toutes les entreprises en septembre 2026, et en émission pour les micro-entreprises en septembre 2027. Il faudra brancher une plateforme agréée ;
- rappels par notification.
