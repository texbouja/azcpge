# 0.22.10 — Le format des planches

Sadik, 28 oct. 2026 : le PDF des planches d'un groupe (*Mes colles ›
Planches*) est figé en A4 paysage, deux planches par feuille (0.22.4). Une
planche de physique est plus longue et porte des schémas : une demi-feuille
A5 ne lui suffit souvent pas. **Le bouton PDF ouvre une modale** où le
colleur choisit le papier, l'orientation et le nombre de planches par
feuille ; le socle les passe à Typst.

## Le choix

| champ | valeurs | par défaut |
| --- | --- | --- |
| Papier | A3, A4, A5 | A4 |
| Orientation | portrait, paysage | paysage |
| Par feuille | 1, 2, 4 | 2 |

Le défaut est le format d'aujourd'hui. Le dernier choix se retient dans le
navigateur (préférence de confort), et rouvre la modale tel quel.

## La composition : la case, puis la feuille

Une feuille de *n* planches est **une imposition** : les planches se
composent d'abord à la taille d'une case — la feuille coupée en deux sur
sa longueur (2), ou en quatre (4) —, puis leurs pages se posent *n* par
feuille, dans l'ordre de lecture, avec des repères de coupe.

- **Chaque élève commence sa case.** Sa planche y coule, et déborde sur la
  case suivante si elle est longue : rien ne se coupe ni ne se réduit.
- **Une page de PDF déposé** occupe la place qui reste dans la case (comme
  la planche seule), au lieu des 100 mm fixes de la colonne.
- **À une par feuille**, pas d'imposition : la planche se compose au format
  de la feuille.
- La case garde 10 mm de marge de chaque côté : coupée, chaque moitié les
  garde, comme les demi-feuilles de 0.22.4. L'en-tête de chaque planche (la
  ligne du centre, l'élève, la ligne de la colle) ne change pas.

Les pages imposées restent vectorielles : Typst pose une page de PDF comme
une image (`image(…, page: k)`), sans la pixelliser.

## Lots

1. **La composition** — le paquet (`planches`, `imposition`), la source
   (`sourceDesPlanchesDuGroupe` prend le format), la route
   (`?papier&orientation&par`, bornés aux listes), les tests.
2. **La modale** — le bouton PDF l'ouvre ; trois choix, *Télécharger*.
   Vérifiée au téléphone.
3. **En ligne** — bascule, essai sur une vraie planche de physique.

## Ce qu'on ne fait pas

- Pas d'autre papier (Letter, B5) ni de marges réglables.
- La planche seule, le rapport de colle et leurs PDF ne changent pas.
