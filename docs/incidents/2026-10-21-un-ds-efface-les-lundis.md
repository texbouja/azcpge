# 21 oct. 2026 — Libérer un lundi pour un DS efface les lundis de l'année

## Ce qui est tombé

Pour un DS de maths le lundi 26 oct. de 8 h à 12 h, en MP\*, MP1 et MP2, la
scolarité a voulu libérer la matinée. En MP\* et MP1, les cours du lundi ont
disparu **sur toute l'année** ; en MP2, rien n'a été touché, et le DS se pose
par-dessus la physique et la SI. Signalé par Sadik le 24 oct.

## La chronologie

- **21 oct., 14 h 50 – 14 h 59 (UTC)** — huit corrections de règle, par
  *Corriger la règle* dans l'Emploi du temps, puis l'intégration du DS ;
- **22 oct.** — un second DS du même jour est posé et publié par un autre
  compte ;
- **24 oct., 8 h** — signalement ; diagnostic par le journal d'audit et la
  sauvegarde du 19 oct. au soir.

## Le diagnostic

D'abord soupçonné : l'intégration du DS, qui aurait retiré des séances. Écarté :
`poserLesSeances` n'efface rien, elle ajoute ; et le journal d'audit montre,
juste avant l'intégration, les corrections de règle.

| règle | avant (19 oct.) | après (21 oct.) |
| --- | --- | --- |
| MP\* Maths lun. 8–10 h, 10–12 h | 7 sept. → 14 mars | 7 sept. → **19 oct.** (6 séances) |
| MP1 Maths lun. 8–10 h, 10–12 h | 7 sept. → 14 mars | **27 oct.** → 14 mars (14 séances) |
| MP\* Physique lun. | 14–16 h, 7 sept. → 14 mars | 16–18 h, **26 oct. seul** (1 séance) |
| MP\* Français lun. | 16–18 h | **14–16 h**, toute l'année |

## La cause

*Corriger la règle* réécrit **toute la série** : les séances non appelées sont
supprimées et refaites selon les nouvelles dates. Resserrer *Première séance /
Jusqu'au* pour libérer une semaine retire donc toutes les autres ; changer
l'heure d'une semaine la change pour l'année. Rien n'avertissait. Le geste
voulu — « cette semaine seulement » — n'existait pas : il a été ajouté le
24 oct. (`feat(sis): corriger une règle pour une période seulement`), après les
faits.

Aucune absence ni entrée du cahier n'est perdue : les séances supprimées
n'avaient ni appel ni cahier (celles qui en avaient se détachent et restent).

## Ce qu'on a fait (24 oct.)

Sauvegarde `avant-reparation-lundis`, puis `scripts/az/reparer-les-lundis-mp.ts`
(essai à blanc d'abord) : les six règles reprennent leur définition du 19 oct.
et se régénèrent comme *Corriger la règle* ; le 26 oct. écarté des quatre
règles de maths (le DS) ; en MP\*, le 26 oct. seul, Français 14–16 h et
Physique 16–18 h, par le réaménagement pour une période. Une séance détachée
de MP1 (7 sept., 8–12 h) a failli être doublée par la régénération : le
script évite toute date où une séance détachée de la même matière chevauche.
Lundi 2 nov. en MP\* : Maths 8–10, 10–12, Physique 14–16, Français 16–18.

L'intention prêtée à la scolarité — l'échange Français/Physique pour le 26
seulement — est une lecture : le 19 oct., l'ordre était Physique puis
Français, toute l'année.

## Ce qui reste ouvert

- Republier les calendriers de MP\* et MP1.
- MP1 : le TIPE est posé sur le Français, le lundi 14–16 h (21 séances) ; seul
  chevauchement de règles en base.
- MP2 : le DS chevauche la physique et la SI le 26 oct.
- Le chevauchement en général : une période intégrée s'ajoute aux séances
  en place, sans les remplacer (chantier à venir, « Ne pas remplacer »).
