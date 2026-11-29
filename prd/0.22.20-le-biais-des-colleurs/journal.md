# 0.22.20 — journal

## 29 nov. 2026

**Chemin écarté — l'échelle min–max de chaque colleur ramenée à 7–17**
(proposition de Sadik). Une note extrême isolée déforme l'échelle : un 0
chez BENKIRANE et HRAICH, un 1 chez BASSO, jusqu'à +7 points sur une
moyenne d'élève. Puis Sadik : « il se peut qu'un colleur n'ait jamais
l'occasion de donner sa note la plus faible car il n'aura collé que de bons
éléments ». Toute échelle tirée des seules notes d'un colleur confond sa
sévérité et le niveau de ses élèves. Code retiré avant tout commit.

**Chemins écartés aussi** — biais et étalement par colleur (deux paramètres
par colleur, trop peu de données au T1) ; les DS comme référence (l'écrit
ne mesure pas l'oral, et a sa propre harmonisation).

**Question → réponse (Sadik).** Échelle sur le trimestre ; par colleur et
matière ; note brute par colle, ajustée en moyenne ; chimie, anglais et CAT
exclus (« les matières avec le moins de colle par élève »). Les cinq points
du bilan acceptés ; pas de paramètre fixe hormis la réduction (code) et la
liste des matières (configuration).

**Essai sur le T1 réel** (≈ 3 400 notes MP et MPSI). Maths, physique,
français : biais de −1 à +1,5 ; aucune moyenne ne bouge d'un point ; biais
stables d'une moitié du trimestre à l'autre en maths et physique, moins en
français MP ; corrélation colles–DS améliorée dans 5 cas sur 6 (maths MP :
0,73 → 0,70). En MPSI, anglais, chimie et CAT : chaque colleur a ses
propres élèves — rien ne se mesure, le garde-fou le dit seul. Anglais MP :
mesurable, mais −1 pour tout MP2 sur un biais mesuré ailleurs — exclu.

**Ordre de la bascule.** `colles_sans_ajustement` posée en base avant la
bascule (l'ancien code l'ignore) : les matières exclues ne s'ajustent jamais,
même un instant.
