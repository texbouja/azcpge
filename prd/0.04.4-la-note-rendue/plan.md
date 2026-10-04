# 0.04.4 — La note rendue

Le septième chantier de l'ordre de 0.40 (plan 0.40, § 8). Il reprend le
constat **D3** du relevé (`prd/0.40-audits-avant-prod/releve.md`) et se
range dans la suite des devoirs et des notes (0.04).

## 1. Tranché (Sadik, 3 oct.)

> La note se lit après un geste ; une note corrigée ensuite ne change pas
> sans explication donnée à l'élève.

## 2. Ce qui existe (relevé du 4 oct.)

- **La saisie** : la scolarité saisit, sous `notes › saisir` (`admin`,
  `superStaff`, `staff`), à la main ou par import, puis **Enregistrer**
  (0.13.1). Le professeur lit, et signale par une **rectification**, que la
  scolarité accepte ou refuse (0.04, règle 2). L'arbitrage porte le motif
  du professeur, adressé à la scolarité.
- **L'élève lit sa note dès l'enregistrement**, à trois endroits :
  - l'écran des devoirs (`notes › consulter`, portée `soi`) ;
  - *Ma fiche*, avec sa moyenne (`lib/sis/suivi.ts`, sur
    `grillesDesMoyennes`) ;
  - ses réclamations, qui visent un devoir (0.23).

  Le bulletin, lui, est composé après le conseil, sur des valeurs gelées.
- **« Publier » est déjà pris** : publier un devoir pose sa date dans les
  agendas (`devoir-en-base.ts`). Le geste des notes ne peut pas porter ce
  nom.
- **Une note sur 20 dépend de toute l'épreuve** (0.04, règle 4) : elle
  vient du barème et de la fourchette d'harmonisation, appliqués aux
  extrêmes de l'épreuve. Ajouter une copie, ou changer le barème ou la
  fourchette, déplace donc la note de tous.
- **En base**, seules les deux épreuves de la démonstration ont des notes
  (24).

## 3. Le modèle

### 3.1 Rendre

Une épreuve se **rend** (§ 6, point 1) : c'est un geste de la scolarité sur
l'épreuve entière, toutes classes ensemble. L'harmonisation porte sur
toute l'épreuve, et ses notes ne peuvent donc paraître que toutes à la
fois. Le geste pose `devoirs.rendu_le` (un instant) et `rendu_par`.

- **Avant**, l'élève voit l'épreuve, sa date et sa matière, mais pas sa
  note. Sa moyenne ne la compte pas, et il ne peut pas réclamer sur elle.
- **Après**, il lit sa note, à l'écran des devoirs comme dans *Ma fiche*.
- Le professeur et la scolarité lisent les notes avant comme après : seul
  l'élève attend.
- On ne rend une épreuve que si **toutes les copies attendues sont
  saisies**, notes ou absences. Sinon, une copie ajoutée plus tard
  déplacerait la note de tous (§ 6, point 3).

### 3.2 Corriger une note rendue

Après le rendu, tout changement d'une note de l'épreuve exige un **motif
écrit pour l'élève**, et se garde : `notes_corrections` (l'épreuve,
l'élève, l'avant, l'après, le motif, qui, quand). Trois chemins changent
une note rendue :

| chemin | motif |
| --- | --- |
| la saisie ou l'import d'une note de l'épreuve | un motif par enregistrement, pour les copies qu'il change |
| une rectification acceptée | le motif, proposé d'après celui du professeur, se relit avant l'acceptation |
| le barème ou la fourchette | un motif pour l'épreuve : toutes les notes bougent, et chaque élève lit le même |

Sans motif, le serveur refuse (`motif_requis`).

L'élève lit, sous sa note, **« corrigée le … »** et le motif. La note
d'avant n'est pas montrée : le motif dit ce qui a changé.

### 3.3 Les épreuves déjà en base

La migration pose `rendu_le` sur les deux épreuves de la démonstration :
elles étaient lisibles, et le restent.

## 4. Les lots

1. **La migration** : `rendu_le`, `rendu_par`, `notes_corrections`, et les
   deux épreuves de la démonstration rendues.
2. **Le serveur** :
   - l'élève ne lit que les notes rendues (devoirs, *Ma fiche*, moyenne,
     réclamations) ;
   - le geste **Rendre**, avec ses refus (copies manquantes, déjà rendue) ;
   - le motif exigé sur les trois chemins.
3. **Les écrans** :
   - *Saisie* : **Rendre** sur la section de l'épreuve, et l'état
     rendue / à rendre ;
   - le motif demandé quand il le faut ;
   - pour l'élève, la note rendue et la correction.
4. **Les épreuves rejouables** : un élève devant une épreuve non rendue,
   par chaque route ; une correction sans motif refusée.
5. **Recette**, sur poste et téléphone, avec la démonstration :
   - une épreuve saisie que l'élève ne voit pas ;
   - rendue, qu'il voit ;
   - corrigée, avec le motif sous la note.

## 5. Ce que le chantier ne fait pas

- **Les colles** : leur note est l'évaluation du colleur, lue aussitôt
  (0.22). D3 vise les DS.
- **Les coefficients** déplacent une moyenne, pas une note : ils restent
  libres.
- **Le bulletin** se compose déjà sur des valeurs gelées.

## 6. À trancher

1. **Le nom du geste** : **« Rendre »** (rendre les copies), puisque
   « Publier » est pris par l'agenda. Ou un autre mot.
2. **Qui rend** : la scolarité, qui tient `notes › saisir`. Ou bien le
   professeur aussi, pour ses épreuves.
3. **Toutes les copies d'abord** : refuser de rendre une épreuve
   incomplète (recommandé, § 3.1). Ou bien rendre quand même, et traiter
   chaque copie ajoutée ensuite comme une correction de toute l'épreuve.
4. **Un rendu ne se reprend pas** (recommandé) : une erreur se corrige avec
   un motif. Le reprendre ferait disparaître une note déjà lue, sans
   explication.
5. **L'élève est-il prévenu** quand une épreuve est rendue, ou qu'une note
   est corrigée ? Par un courrier, comme les rappels, ou rien de plus que
   l'écran.
