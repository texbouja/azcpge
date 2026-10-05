# 0.22.3 — La colle à la main

Sadik, 5 oct. 2026 : l'écran *Colloscope* n'ajoute une colle que par
l'import d'un classeur entier. Il demande :

1. **Ajouter une colle seule**, par une modale à cinq champs : la matière,
   le colleur, le groupe de la première semaine — ceux des autres semaines
   s'en déduisent —, le créneau et la salle.
2. **Dire le fichier avant de le demander** : le bouton *Importer* ne dit
   rien du format ni des colonnes obligatoires. Il ouvre d'abord une modale
   qui décrit le fichier attendu, puis le choisit. Le colloscope d'abord ;
   les autres imports plus tard, par la même modale.

Amende 0.22, lot 3 (le colloscope) et lot 3.1 (la ligne corrigée).

## 1. Ce que la base montre

Les rotations des sept colloscopes de 2026-2027 (relevé du 5 oct.) sont
toutes **circulaires** : la ligne qui commence par `Gk` passe `Gk+1` la
semaine suivante, et revient à `G1` après le dernier. Chaque classe a
exactement une ligne par groupe de départ — dix en MP, huit en MPSI.

Une ligne **porte une rotation, et ses créneaux la partagent** (schéma
`colles_lignes`, `colles_creneaux`). Une colle nouvelle dont le groupe de
première semaine est `Gk` a donc déjà sa ligne : celle qui commence par
`Gk`.

## 2. Ajouter une colle

**La modale** — *Ajouter une colle*, en tête de la table, pour qui écrit le
colloscope, sur la classe montrée et la nature choisie (colle, simulation) :

| champ | valeurs | |
| --- | --- | --- |
| Matière | les matières de colle (celles de la modale d'une ligne) | obligatoire |
| Colleur | les colleurs de la matière, ou `A DEF` | |
| Groupe, semaine 1 | les groupes de la classe | obligatoire |
| Jour, heure | lundi … dimanche, `HH:MM`, ou `A DEF` | |
| Salle | texte, ou `A DEF` | |

Le vide vaut `A DEF`, comme à l'import et dans la modale d'une ligne : un
colloscope se pose souvent avant que tout soit fixé.

**La déduction** (pure, `lib/sis/colloscope-ligne.ts`) :

1. une ligne du colloscope commence par ce groupe → **sa rotation**, et la
   colle s'ajoute à ses créneaux ;
2. sinon → la rotation circulaire sur les groupes de la classe, triés par
   leur numéro, sur les colonnes du colloscope ; une ligne neuve, au rang
   suivant.

La règle 1 garde le colloscope tel que le staff l'a écrit, même si un jour
sa rotation cesse d'être circulaire ; la règle 2 ne sert qu'à une ligne qui
manque.

Une ligne pleine (`MAX_CRENEAUX`, quatre) se refuse : `ligne_pleine`. La
modale montre, sous le groupe, la rotation déduite — une donnée, pas une
phrase.

**L'écriture** : `POST /api/sis/colloscope/[classeId]/colles?nature=`,
sous `colloscope › ecrire`. Comme une ligne corrigée, l'ajout **dépublie**
la classe (`publieLe` vidé, `modifieLe` posé) : ses élèves ont reçu un
colloscope qui n'est plus celui-ci. L'emploi du temps attend *Intégrer*.
Tracé comme les autres écritures du colloscope.

## 3. Dire le fichier

**Une modale commune**, `components/sis/modale-import.tsx` : le titre de
l'import, le format accepté, **les colonnes** — en-tête, autres noms
acceptés, valeurs lues, obligatoire ou non —, un **exemple** en grille, puis
*Choisir le fichier*. Elle prend des champs de la forme de `ChampImport`
(0.13) : les autres imports la recevront avec leur déclaration telle
qu'elle est.

**Pour le colloscope**, ce que `lireColloscope` lit, dit tel quel :

- un classeur `.xlsx`, **une feuille par classe**, nommée comme elle ; les
  feuilles masquées sont ignorées ;
- l'en-tête se reconnaît à `Matière` ; **les colonnes qui le précèdent sont
  les semaines du cycle**, une cellule `G1`, `G2`… par ligne ;
- puis, **par créneau de la ligne**, un bloc `Matière`, `Nom Colleur`,
  `Jour`, `Horaire`, `Salle` — répété autant de fois que la ligne a de
  créneaux ;
- `A DEF` ou vide : pas encore fixé ;
- une ligne qui ne commence pas par un groupe est ignorée (titres,
  cellules fusionnées).

## 4. Ce qu'on ne fait pas

- **Créer un colloscope de rien à la main** : une classe sans colloscope
  n'a ni colonnes ni onglet ; l'import le pose. La modale s'ouvre sur une
  classe qui en a un.
- **Un colleur hors de la liste** : la liste est celle de la modale d'une
  ligne (enseignants affectés à la matière, colleurs déjà reconnus). Un
  colleur nouveau entre par l'annuaire, ou par l'import.
- **Les autres imports** (personnes, notes, groupes) : la modale est prête
  pour eux, ils la recevront plus tard (Sadik).
- **Un modèle à télécharger** : non demandé.

## 5. Lots

| lot | |
| --- | --- |
| 1 | la déduction et la route d'ajout, avec leurs tests |
| 2 | la modale *Ajouter une colle* |
| 3 | la modale d'import, commune, et celle du colloscope |
| 4 | recette en ligne, sur la classe DÉMO, ordinateur et téléphone |

## 6. Amendement — Sadik, 5 oct. 2026, après la première livraison

- **La classe dans la modale** : elle s'ouvre sur la classe montrée, et se
  change là ; les groupes et la rotation déduite suivent la classe choisie.
  Après l'ajout, l'écran montre la classe écrite.
- **Un compte de démonstration pour la scolarité** : `demo.scolarite@`,
  rôle `staff`, entré par *Voir comme* comme les trois autres, posé par
  `scripts/demo-poser.ts`. **Le colloscope** (lecture, ajout, correction,
  intégration, publication, import) **lit le monde du compte** : la
  démonstration ne voit que la classe DÉMO et ses colleurs, les comptes
  réels jamais elle ; les bornes des niveaux, communes aux classes réelles,
  ne se montrent pas à la démonstration.

| lot | |
| --- | --- |
| 5 | la classe dans la modale |
| 6 | le compte de démonstration de la scolarité, et le colloscope à deux mondes |
| 7 | pose du compte, recette par lui sur DÉMO |

## 7. Retour — Sadik, 5 oct. 2026

- **Pas de scolarité dans *Voir comme*** : le superStaff voit tout ce que
  voit le staff, avec presque les mêmes écrans. Le lot 6 se défait — compte,
  menu, colloscope à deux mondes — **sauf** la correction des colleurs : un
  enseignant de démonstration ne s'offre plus comme colleur d'une classe
  réelle. La porte des comptes de démonstration (lot 8) reste.
- **Un compte de la scolarité pour les recettes de l'agent**,
  `recette.scolarite@mpstar.ma` : rôle `staff`, sans fiche au SIS, durable.
  Sadik pose sa boîte une fois (`scripts/poser-une-boite.sh`, qui lit
  l'admin de secours) ; l'agent pose l'identité et le rôle, et, à chaque
  recette, un mot de passe neuf qu'il détruit ensuite avec les sessions.

| lot | |
| --- | --- |
| 9 | le retour du lot 6 |
| 10 | la pose d'une boîte, et le compte de recette |
