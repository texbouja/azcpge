# 0.22.19 — La grille retirée

Sadik, 25 nov. 2026 : « Dans Paramètres/Coefficients, il n'est pas possible
de supprimer une grille de notation des colles et le système n'interdit pas
de donner un même nom à deux grilles dans une même matière. »

## Ce qui était

Une grille ne se retirait que si rien ne l'employait : la corbeille
n'apparaissait pas sur une grille qui porte des notes — les « Obsolète »
d'anglais (51 fiches) et de culture arabe (30). Modifier une grille employée
en créait une nouvelle, sous le même nom, et l'ancienne restait à l'écran.
Aucun contrôle de nom : deux « Concours blanc » en mathématiques.

## Ce qu'on fait

- **Retirer** sur toute grille. Libre, elle s'efface, comme avant. Employée,
  elle **se retire** (`retiree_le`, migration 0195) : hors des Paramètres et
  du choix des colleurs ; les colles qui l'ont posée la gardent, leurs notes
  et leurs moyennes ne bougent pas. La confirmation le dit.
- Une grille employée **modifiée** en une nouvelle : l'ancienne se retire de
  même.
- Retirée, la grille par défaut passe à la plus ancienne qui reste.
- **Un nom par matière** : une grille nouvelle ou renommée au nom d'une autre
  grille en service de la matière — casse, accents et espaces mis à part —
  est refusée (`nom_pris`). Les doublons d'avant restent jusqu'à ce qu'on
  en retire un.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **retirer, nommer** | migration 0195 (appliquée avant la bascule) ; la route, le choix du colleur, l'écran |
| 2 — **recette** | au téléphone : retirer « Obsolète », renommer une grille au nom d'une autre |
