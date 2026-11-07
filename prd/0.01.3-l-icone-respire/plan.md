# 0.01.3 — L'icône respire

Sadik, 29 oct. 2026 : le monogramme du centre, carré et serré, est coupé
par les navigateurs et par Android — favicon, icône de l'application,
icône de la notification.

## 1. Pourquoi il est coupé

- **Le dessin n'a pas d'air** : dans `monogramme-clair.png` (1024 px), il
  va de 62 à 962 px en largeur, 88 % ; le favicon de 180 px, 89 %.
- **La même image sert deux usages** : le manifeste la donne en `any` et
  en `maskable` (`app/manifest.ts`). Une icône `maskable`, Android la
  découpe à sa forme (cercle, carré arrondi) dans la **zone sûre**, le
  disque central de 80 % : le haut du « A » et le bas de « CPGE » tombent.
  C'est l'icône de gauche de la notification, et celle de l'application
  installée.
- Les navigateurs arrondissent aussi le favicon, par endroits (onglets du
  téléphone, raccourcis).

## 2. Ce qui change

Tout se dérive du monogramme, par `/api/pwa-icon/<taille>`, sans toucher
aux fichiers de la marque :

| usage | rendu |
| --- | --- |
| ordinaire (`any`), favicon, badge de notification | marges transparentes rognées, le dessin à **80 %** du côté, fond transparent |
| `maskable` (`?masque`) | le dessin à **60 %**, sur un fond plein (`pwaBackgroundColor`, blanc) : il tient dans la zone sûre, quelle que soit la forme |

Le manifeste sert la seconde en `maskable`. Le favicon et l'icône
d'écran d'accueil passent par la même route, aux tailles 32, 48 et 180.

## 3. Lot

Un lot : la route, le manifeste, le favicon ; l'image relue à chaque
taille, découpée au disque de la zone sûre ; la bascule ; l'essai sur le
téléphone de Sadik (une application installée garde son ancienne icône
jusqu'à ce qu'Android relise le manifeste, ou qu'on la réinstalle).

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la bascule, l'essai sur le téléphone de Sadik ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
