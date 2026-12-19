# 0.38.1 — Les programmes marocains

Sadik, 19 déc. 2026 :

> J'aimerais aussi publier les programmes des CPGE marocaines sur le mur.
> Renomme la section Programmes en Programmes FR et ajoute une section
> Programmes MA. Dans l'écran d'un programme, ajoute les sections « Première
> année » et « Deuxième année » et étale les programmes sur les deux
> sections. […] Seuls les programmes MP et MPSI doivent être ajoutés.

Puis : les programmes marocains se publient en PDF seulement, chacun en
deux formats, A4 et écran ; le modèle est celui des autres publications.

## 1. La source

Les PDF du Ministère, chacun en deux formats (`…-A4.pdf`, `…-ecran.pdf`),
posés sous les noms `Impression.pdf` et `Écran.pdf`.
Ceux de la MPSI et de la MP, et les programmes communs qui les couvrent
(français, culture arabe et traduction, anglais, informatique de première
année) : huit en première année, huit en deuxième.

**Files est la seule source.** Ils se posent dans le Drive du centre (compte
`lms`), sous le dossier *Programmes* de 0.38, dont ils héritent du partage :

```
Programmes/
  MP/  ECS/          (0.38, la copie du dépôt)
  Maroc/
    Mathématiques/
      MPSI/   Écran.pdf · Impression.pdf · Programme.md
      MP/     Écran.pdf · Impression.pdf · Programme.md
    Physique/  Chimie/  Sciences industrielles de l'ingénieur/
    Informatique/  Français/  Culture arabe et traduction/  Anglais/
```

`Programme.md` est la fiche du programme : son en-tête porte la ligne de la
carte (`description: "…"`), que sisadmin@ corrige dans Files.

Ils se posent par la tâche `poser-dans-files`, qui reçoit la racine
`programmes` et n'y écrit que sous `Maroc/` :

```sh
scripts/tache-du-socle.sh poser-dans-files --pour-de-vrai \
  'racine=programmes&chemin=Maroc%2FMath%C3%A9matiques%2FMPSI%2FImpression.pdf' prg-mat-1e-mpsi-A4.pdf
```

## 2. Les écrans

*Mur du centre* › *Infos* : **Programmes FR** (l'écran de 0.38),
**Programmes MA**.

- **Les deux écrans** rangent leurs cartes sous *Première année* puis
  *Deuxième année* ; une année sans carte retenue par le filtre ne paraît pas.
- **Programmes MA** : une carte par programme, la matière, la classe en
  étiquette, la description, ses PDF en pastilles (*Écran*, *Impression*) comme un sujet de concours : le nom ouvre
  la liseuse, puis *Lire* et *Télécharger*. Le filtre : matière, niveau.
  L'écran lit `Programmes/Maroc/` au nom du compte des tâches, relu au plus
  toutes les 60 s, et **le socle sert les PDF**
  (`/api/lms/programmes/marocains/<nœud>`), au même nom : tous ceux qui
  entrent au Mur les lisent, sans partage par groupe (0.66). Le
  téléchargement dit le programme : `Mathématiques — MPSI (Impression).pdf`.

## 3. Le lot

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | tout | les deux sections du Mur, les années, les seize programmes dans Files ; poste et téléphone |

## 4. Recette (19 déc.)

**En ligne**, compte de recette (staff, sans groupe), 390 et 1366 px :
*Programmes FR* et *Programmes MA* dans *Infos* ; les deux écrans rangés
sous *Première année* et *Deuxième année*, aucun débordement ; seize cartes
marocaines, chacune ses deux pastilles ; la pastille *Écran* de
*Mathématiques — MPSI* ouvre la liseuse (83 pages) ; le téléchargement rend
`Mathématiques — MPSI (A4).pdf` ; un nœud hors de `Maroc/` rend 404. Dans
Files, les 32 PDF posés par la tâche ; relancée, elle les dit identiques.
Mot de passe et sessions du compte de recette retirés, ses visites effacées
de l'audimat.

**La carte, reprise le même jour** (« trop rustique ») : la classe en
étiquette, la description de la fiche en entier, les pastilles *Écran* et
*Impression* au pied. En ligne, 390 et 1366 px : seize cartes, seize
descriptions, aucun débordement ; *Impression* de *Mathématiques — MPSI*
ouvre la liseuse (54 pages). Dans Files, les seize `A4.pdf` renommés
`Impression.pdf` et les seize `Programme.md` posés par la tâche ; relancée,
elle les dit identiques. Compte de recette refermé.
