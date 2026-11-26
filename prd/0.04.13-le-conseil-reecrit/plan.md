# 0.04.13 — Le conseil de classe, réécrit

Sadik, 26 nov. 2026 : « Un chantier de refactorisation/réécriture : les
conseils de classes. L'écran ne montre rien sous prétexte que l'agenda ne
contient aucun conseil. Or l'agenda n'a pas de nature *Conseil*. […] Le
principe est qu'il doit être un outil de travail qui encadre le déroulement
des conseils de classe. »

## Ce qui était

Un conseil naissait d'un événement *Conseil* de l'Agenda — que l'Agenda ne
sait plus créer. L'écran restait donc vide : aucun conseil n'existe en base,
ni appréciation, ni validation. L'écran lui-même était un carrousel de
bulletins dont l'organisation n'avait pas été arrêtée.

## Ce qu'on fait

Arbitrages de Sadik, 26 nov. :

### 1. Le conseil existe de lui-même

L'écran propose **un conseil par trimestre et par niveau** — T1 MP (MP*,
MP1, MP2), T1 MPSI (MPSI1 à MPSI4), T1 ECS1, T1 ECS2 —, sans rien demander
à l'Agenda. On l'ouvre, il est là. Il ne s'écrit en base qu'au premier geste
qui laisse une trace : une grille choisie, une appréciation, une validation.

Un **filtre de classe** resserre l'écran sur une classe du niveau ; les
chiffres de niveau restent ceux du niveau entier.

### 2. Tout se lit en direct

Rien n'est recopié avant la clôture : une note corrigée dans *Saisie*, une
dispense posée, une colle reprise se voient au prochain affichage du
conseil. Un bouton *Actualiser* relit sans quitter l'élève en cours.

### 3. La grille de coefficients

Un **sélecteur** en tête de l'écran : CCMP, X, CCS, CCINP… Choisir une grille
**la fixe pour le conseil**, pour tous ceux qui le regardent, jusqu'à la
clôture : moyennes générales et rangs suivent aussitôt, dans les deux modes,
et le bulletin la reprend. Par défaut, la grille par défaut de la filière
(CCMP pour MP).

### 4. Le mode *Cartes*

Une carte par élève, qu'on fait défiler comme un carrousel (flèches, clavier,
glissé au téléphone) pour discuter au cas par cas. La carte porte :

- une **grille, une matière par ligne** : la moyenne de l'élève, son **rang
  dans la classe** et **dans le niveau**, la **moyenne de la classe**, la
  **moyenne du niveau**, le **minimum et le maximum** de la classe et du
  niveau ;
- la **moyenne générale**, avec ses deux rangs ;
- l'**appréciation globale** du conseil, qui s'enregistre en l'écrivant.

Le minimum et le maximum sont ceux des moyennes des élèves dans la matière
(la meilleure et la plus faible moyenne de la classe, du niveau).

### 5. Le mode *Grille*

Une ligne par élève : pour chaque matière, sa moyenne et ses deux rangs
(classe, niveau) ; puis la moyenne générale et ses deux rangs. Les colonnes
suivent la grille de coefficients choisie. Un clic sur un élève ouvre sa
carte. Au téléphone, le tableau défile de côté dans son cadre.

### 6. La clôture, gardée

Validations des professeurs, gel des notes, bulletins PDF, décisions de
fin d'année : mêmes règles qu'aujourd'hui, rattachées au nouveau conseil.

### Ce qu'on ne fait pas

- Pas de nature *Conseil* dans l'Agenda : la date d'un conseil n'est pas ce
  qui le fait exister.
- Pas de modification des coefficients d'une grille depuis le conseil dans
  ce chantier : on choisit une grille, on ne la retouche pas ici
  (*Paramètres › Coefficients* reste le lieu où elles s'écrivent).

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le conseil sans l'Agenda** | la liste des conseils par trimestre et niveau ; ouvrir un conseil ; la base accepte un conseil sans événement |
| 2 — **le calcul** | moyennes, rangs classe et niveau, moyennes, minima et maxima de classe et de niveau, moyenne générale — en direct, selon la grille |
| 3 — **la grille de coefficients** | le sélecteur ; la grille fixée pour le conseil |
| 4 — **le mode Cartes** | le carrousel ; l'appréciation globale |
| 5 — **le mode Grille** | le tableau du niveau ou de la classe |
| 6 — **la clôture** | validations, gel, bulletins, décisions, sur le nouveau conseil |
| 7 — **recette** | au téléphone et au bureau, un conseil de T1 MP déroulé |

## Tranché

1. **L'appréciation par matière** des professeurs se lit sur la carte, sous
   chaque matière, repliée sur une ligne (Sadik, 26 nov. : « Oui »).
2. **Les absences** : deux nombres sur la carte, absences justifiées et
   absences non justifiées (Sadik, 26 nov.).

## État (26 nov. 2026)

Lots 1 à 5 livrés ; la clôture (lot 6) passe par le conseil nouveau sans
changement de règle — son chargement, le bulletin et les réclamations
lisent le conseil par son niveau. Vérifié en base, à blanc, sur T1 MP avec
CCMP : 88 élèves, 87 moyennes générales (un élève sans note d'info, de SI
ni de chimie), moyenne de niveau 11,49, rangs de classe et de niveau
cohérents.

Reste : la recette au téléphone et au bureau (lot 7), sur un conseil
ouvert pour de vrai ; puis une clôture complète, validations comprises.
