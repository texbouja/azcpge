# Améliorer le scanner d'azcpge

Rapport du 27 déc. 2026, à l'intention de Claude sur le VPS. Il porte sur le
Scanner du chantier 0.27, lu au commit `0f177e6` (26 déc.). C'est une
proposition : aucun code du dépôt n'a été modifié, et Sadik n'a encore validé
aucun lot. Le plan du chantier reste à écrire selon `prd/README.md`.

## En bref

| Lot | Modification | Gain | Effort |
| --- | --- | --- | --- |
| 1 | Autoriser WebAssembly dans la CSP | détection 2 fois plus rapide dès scanic 1.6 ; préalable au lot 3 | très faible |
| 2 | scanic 1.6.0 → 2.0.0 | avec le lot 1, détection ~10 ms au lieu de ~96 | faible |
| 3 | Détecteur neuronal, hébergé chez nous | 14 images sur 17 bien cadrées, au lieu de 10 | faible |
| 4 | Filtre « épuré » | les traits de crayon pâles ne disparaissent plus | faible |
| 5 | Pages gardées en `Blob` plutôt qu'en `canvas` | moins de mémoire sur téléphone | faible |
| 6 | Aperçu en direct et déclenchement automatique | plusieurs pages à la suite, sans quitter l'onglet | moyen |

Ordre conseillé : 1, 2, 3, puis 4 et 5, puis 6. Le lot 3 exige les lots 1 et 2.
Le lot 6 exige le lot 1 et gagne beaucoup à suivre le lot 3.

## Deux blocages dans `proxy.ts`

Reproduits dans Chromium avec la CSP et la `Permissions-Policy` de production.

1. **WebAssembly est refusé.** `scriptSrc` vaut `'self' 'nonce-…'` en
   production (l. 269). scanic se rabat alors en silence sur son code
   JavaScript, plus lent. Le détecteur neuronal, lui, échoue avec une
   `CompileError`. En développement, `'unsafe-eval'` masque le problème : **tout
   essai doit se faire sur une construction de production.**
2. **La caméra est refusée.** La `Permissions-Policy` contient `camera=()`
   (l. 406) : `getUserMedia` répond `NotAllowedError`. L'appareil photo natif
   (`<input capture>`) n'est pas concerné, d'où un scanner qui marche
   aujourd'hui.

| Temps médian, photo de 2400 × 1800 | CSP actuelle | avec `'wasm-unsafe-eval'` |
| --- | --- | --- |
| scanic 1.6.0, détection | 96 ms | 41 ms |
| scanic 2.0.0, détection | 88 ms | 10 ms |
| scanic 2.0.0, redressement | 44 ms | 23 ms |
| scanic 2.0.0, détecteur neuronal | échec | 11 ms |

Mesuré sur un serveur, pas sur un téléphone : seuls les rapports comptent.

## Lot 1 — Autoriser WebAssembly

Dans `proxy.ts`, ajouter `'wasm-unsafe-eval'` à la branche de production de
`scriptSrc`, hors bac à sable :

```ts
: `'self' 'nonce-${nonce}' 'wasm-unsafe-eval'`;
```

Ce mot-clé autorise la compilation WebAssembly, sans ouvrir `eval` au
JavaScript. Ne pas mettre `'unsafe-eval'`.

Facultatif : `worker-src 'self' blob:` laisse scanic 2 redresser en parallèle.
Le gain mesuré est négligeable (21 ms contre 23). Sans cette directive, scanic
travaille sur un seul fil et la console signale un refus sans conséquence.

**Vérifier :** ajouter un cas à `lib/__tests__/proxy-security-headers.test.ts` ;
en production, `WebAssembly.compile` n'est plus refusé.

## Lot 2 — scanic 2.0.0

`package.json` : `"scanic": "2.0.0"`, version exacte (MIT, publiée le 21 déc.).

Les fonctions employées par `bouton-scanner.tsx` existent toujours :
`scanDocument`, `extractDocument`, `createCornerEditor`. La rupture annoncée ne
touche que les fichiers du détecteur neuronal, que nous n'hébergeons pas encore.
Je n'ai pas lancé `npm run typecheck` avec la version 2 : à faire en premier.

**Vérifier :** l'éditeur de coins (loupe, libellés, couleur) au toucher, sur
Android et iPhone.

## Lot 3 — Le détecteur neuronal, hébergé chez nous

Le plan 0.27 l'écartait parce qu'il venait d'un CDN. Il ne demande plus qu'un
fichier de poids, `doccornernet_lean.bin` (1 736 228 octets), que nous pouvons
servir : rien ne sort du socle. Le moteur est inclus dans scanic.

Essai sur les 17 images de test de scanic, avec les réglages d'azcpge (photo
ramenée à 2400 px, `maxProcessingDimension: 800`). « Bien cadrée » : le pire
coin est à moins de 2 % de la diagonale.

| Détecteur | Bien cadrées |
| --- | --- |
| 1.6.0 classique (actuel) | 10 / 17 |
| 2.0.0 classique | 11 / 17 |
| 2.0.0 neuronal | **14 / 17** |

Deux réserves : les coins de référence ont été préremplis par un détecteur
neuronal puis corrigés à la main, ce qui peut l'avantager ; et ce ne sont pas
nos copies.

**À faire**

1. Prendre `dist/doccornernet_lean.bin` dans le paquet npm `scanic-ml` 0.3.0 et
   le poser dans `public/scan/`.
2. Ajouter `scan` à `STATIC_ASSET_PATTERN` (`proxy.ts`) :
   `(?:branding|notification|fonts|katex|scan)`. Sinon le chemin est traité
   comme une page à traduire.
3. Dans l'effet de cadrage, essayer le neuronal d'abord, le classique ensuite :

```ts
const options = { mode: "detect", maxProcessingDimension: 800 } as const;
const neuronal = await scanDocument(cadrage, {
  ...options,
  detector: "ml",
  ml: { assetBaseUrl: "/scan/", modelFetchTimeoutMs: 5000 },
}).catch(() => null);
const trouve = neuronal?.success
  ? neuronal
  : await scanDocument(cadrage, { ...options, minDetectionConfidence: 0.5 }).catch(() => null);
```

Pourquoi cet ordre : le classique peut se tromper avec assurance (une image
affichait 0,87 de confiance pour un coin faux de 18 %). Sa confiance ne suffit
donc pas à décider quand appeler le neuronal.

`minDetectionConfidence` change aussi le repli : sous 0,5, l'éditeur s'ouvre sur
son cadre par défaut, et non plus sur un mauvais quadrilatère.

**Ne pas omettre `assetBaseUrl`** : par défaut, scanic télécharge depuis
jsDelivr, et la CSP (`connect-src 'self' https:`) le laisserait faire.

**Vérifier :** l'onglet Réseau ne montre aucune requête vers un hôte tiers ; le
fichier n'est demandé qu'au premier scan ; s'il manque, le classique prend le
relais.

## Lot 4 — Un filtre « épuré »

Le filtre *texte* (`lib/scan/filtres.ts`) efface tout trait plus clair que 12 %
de contraste avec son voisinage. Essai sur des traits synthétiques de 3 px, avec
le code actuel :

| Contraste du trait | *texte* (actuel) | *épuré* (proposé) |
| --- | --- | --- |
| 14 % | gardé | gardé, en gris clair |
| 10 % (crayon pâle) | **effacé** | gardé, en gris clair |
| 7 % | **effacé** | gardé, très clair |
| aplat sombre de 600 px | **vidé** : 21 % restent noirs | non mesuré |

Le filtre *gris*, lui, garde l'ombre de la photo.

La proposition divise chaque pixel par la moyenne de son voisinage : le papier
devient blanc, l'ombre s'en va, les nuances du trait restent. Elle réutilise
l'image intégrale déjà calculée pour *texte*. Avec `somme` et `aire` de ce
filtre :

```ts
const q = (gris[i] * aire) / (somme || 1);
const v = Math.max(0, Math.min(255, (255 * (q - 0.5)) / 0.46));
```

Les constantes 0,5 et 0,46 sont à régler sur de vraies copies : un trait à 20 %
de contraste sort encore clair (170 sur 255).

**À faire :** étendre `Filtre`, `FILTRES`, `QUALITE`, `FORMAT` ; ajouter
`filtre_epure` à la section `scan` de toutes les `locales/` ; ajouter un trait à
10 % de contraste dans `lib/__tests__/scan-filtres.test.ts`. Comparer PNG et JPEG
avant de fixer le format : le poids n'a pas été mesuré.

*Texte* reste le filtre par défaut : c'est un choix de Sadik (0.27, § 6).

## Lot 5 — Alléger la mémoire

Chaque `Page` garde sa page redressée dans un `canvas`. Calcul, non mesuré : une
page de 2400 × 1800 occupe environ 17 Mo, soit 86 Mo pour cinq pages et 345 Mo
pour vingt, le maximum que le centre peut régler. Safari sur iPhone et les
Android modestes risquent d'y perdre l'onglet.

**À faire :** garder `redressee` en `Blob` (JPEG, qualité 0,92) et la décoder par
`createImageBitmap` quand le filtre change ou à l'envoi. Remplacer l'aperçu
`toDataURL` en pleine taille par une image d'environ 1000 px. Remettre à zéro la
largeur des `canvas` temporaires. `changerLeFiltre` devient asynchrone : ignorer
un résultat dépassé si l'usager change encore de filtre.

**Vérifier :** vingt pages de suite sur un iPhone et un Android modeste.

## Lot 6 — Aperçu en direct

Le contour de la feuille s'affiche sur la vidéo, et la photo part seule quand la
feuille est stable. C'est le lot qui change le plus l'usage, surtout pour les
paquets de copies du chantier 0.99. Il écarte aussi un risque noté au journal
0.27 : Android peut fermer l'onglet pendant que l'appareil photo natif est
ouvert.

**À faire**

1. `proxy.ts` : `camera=(self)`, sauf pour `isSandboxPath`. L'en-tête doit
   valoir pour **toutes les pages du socle** : c'est celui du premier document
   chargé qui compte, et la navigation interne n'en charge pas d'autre.
2. Un composant à part, `components/scan/visee.tsx`, chargé au toucher.
   `getUserMedia` demande `facingMode: { ideal: "environment" }` et la plus haute
   définition offerte ; la vidéo porte `playsInline` et `muted`.
3. Passer le `<video>` directement à `scanDocument`, environ 10 fois par seconde,
   un appel à la fois, avec `minDetectionConfidence: 0.5`. Dessiner le contour
   sur un `canvas` transparent.
4. Déclencher quand les quatre coins bougent de moins de 1 % de la diagonale
   pendant environ 800 ms, puis attendre que la feuille change avant de
   reprendre. Ces valeurs sont des points de départ. Garder un bouton manuel.
5. Pour la photo : `ImageCapture.takePhoto()` si le navigateur l'offre, sinon
   l'image courante de la vidéo. **Refaire la détection sur la photo prise** : son
   cadrage peut différer de celui de la vidéo.
6. Garder l'appareil photo natif comme choix visible, et comme repli si la caméra
   est refusée ou absente.
7. Arrêter les pistes (`track.stop()`) à la fermeture et quand la page est
   masquée.

**La qualité décide.** Le plan 0.27 avait préféré l'appareil natif pour sa
netteté. Une vidéo 1080p donne au mieux 1920 px sur la hauteur de la feuille, et
moins si elle ne remplit pas le cadre ; le PDF en attend 1700 (`COTE_MAX`).
Comparer la même copie manuscrite par les deux voies avant de choisir celle qui
s'ouvre par défaut.

## Décisions pour Sadik

1. Quels lots retenir, et sous quel numéro de chantier.
2. Ouvrir `camera=(self)` sur le socle (lot 6).
3. La voie par défaut, visée en direct ou appareil natif, après comparaison.

## Recette commune

- Sur une construction de production, jamais seulement en développement.
- `npm run typecheck`, `npm run lint`, `npm test`.
- Sur un Android et un iPhone réels : copie manuscrite à l'encre, copie au
  crayon, énoncé imprimé, feuille blanche sur table claire, photo de biais avec
  ombre.
- Les trois écrans qui portent le bouton : publications (`lms-formulaire.tsx`),
  planches (`lms-planche.tsx`), cahier de textes (`lms-cahier.tsx`).
- Le poids du PDF, à comparer aux 33 Ko par page de texte relevés en 0.27.

## Sources

- scanic : <https://github.com/marquaye/scanic> (`CHANGELOG.md`,
  `docs/guide/ml-detection.md`)
- Poids du détecteur : paquet npm `scanic-ml` 0.3.0
- Dans le dépôt : `prd/0.27-scans/`, `prd/0.99-la-correction-confiee/plan.md`
