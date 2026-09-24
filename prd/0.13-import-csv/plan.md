# 0.13 — L'import, un seul chemin

Une refactorisation couplée (`prd/README.md`) : elle pose un chemin d'import
unique, que le SIS et le LMS emprunteront partout où l'on importe un tableau.
Le draft le demande : **une fonction pour tous les imports**, un fichier CSV
ou XLSX, une grille éditable, et l'écriture en base seulement sur geste
explicite, une fois la grille propre.

## 1. Ce qui existe

**Une seule action d'import aujourd'hui** : la rentrée (`/sis/import`). Elle
lit un CSV, rend chaque ligne avec ce qui cloche, puis n'écrit, sur second
geste, que les lignes sans reproche ; elle ne supprime jamais personne. Trois
limites, que ce chantier lève :

- **les colonnes se lisent par position** (`NOM, PRÉNOM, , CLASSE, MAIL`) :
  une colonne déplacée ou ajoutée dans le tableur décale tout ;
- **pas de grille** : une ligne fautive se corrige dans le fichier, qu'on
  redépose ;
- **pas de XLSX** : il faut exporter en CSV depuis le tableur.

L'écran Candidats, que le draft cite en exemple, n'a pas d'import aujourd'hui
(§ 8).

## 2. Le chemin commun

Le même pour toute action d'import, dans cet ordre :

1. **déposer** un fichier `.csv` ou `.xlsx` ;
2. **lire les en-têtes** : chaque colonne se reconnaît à son nom, dans
   n'importe quel ordre ; les colonnes en trop sont ignorées. **Une colonne
   demandée qui manque arrête l'import**, avec la liste de ce qui manque —
   rien ne s'ouvre ;
3. **ouvrir la grille** : une ligne par ligne du fichier, chaque cellule
   éditable ;
4. **vérifier** au serveur, ligne à ligne : les champs d'identification se
   cherchent en base, les autres se contrôlent. Ce qui ne va pas se marque
   **sur la cellule**, sans arrêter les autres lignes ;
5. **corriger** dans la grille, et revérifier ;
6. **enregistrer**, par un bouton à part : la seule étape qui écrit.

Le fichier lui-même ne quitte pas le poste : il se lit dans le navigateur, et
seules les lignes de la grille partent au serveur.

## 3. Ce qu'une action d'import déclare

Chaque écran qui importe le fait par une **déclaration**, et rien d'autre :

| élément | ce qu'il porte |
| --- | --- |
| les champs | leur en-tête attendu, leur genre, obligatoire ou non |
| le genre d'un champ | **identification** — une valeur de la base qui désigne la ligne à renseigner (une adresse, une classe) ; ou **donnée** — ce qui s'écrit dans cette ligne |
| la vérification | côté serveur : ce qu'une ligne doit satisfaire, cellule par cellule |
| l'écriture | côté serveur : ce qu'enregistrer fait d'une ligne sans reproche |

Une action peut n'avoir **aucun champ d'identification** — un import qui crée
des lignes, comme celui des candidats.

**La reconnaissance des en-têtes** ignore la casse, les accents et les espaces
de bord : `PRÉNOM`, `Prénom` et `prenom` désignent le même champ.

## 4. Le XLSX

**`read-excel-file`** (MIT, maintenu — dernière version en août 2026) : il
lit un classeur dans le navigateur, sans rien écrire, et rend un tableau de
lignes. Il s'appuie sur `fflate`, déjà présent dans le dépôt, et ajoute trois
petites dépendances. Seule la **première feuille** se lit (§ 8).

Écarté : **`xlsx` (SheetJS)** — la version publiée sur npm est figée à
0.18.5, et ses correctifs de sécurité ne sont distribués que hors du
registre ; **`exceljs`** — vingt mégaoctets et neuf dépendances pour lire un
tableau.

Le CSV reste lu sans dépendance, par le découpage déjà éprouvé du SIS, rendu
commun.

## 5. La grille

Un seul composant pour tous les écrans : en-têtes des champs, une ligne par
ligne du fichier, chaque cellule éditable, l'erreur d'une cellule en
infobulle et en couleur, le compte des lignes prêtes, le bouton
**Enregistrer**. Rien n'y explique ce qu'il fait (`AGENTS.md`).

Sur téléphone, la grille défile dans son cadre, sans faire défiler la page.

## 6. La rentrée, migrée

L'import de la rentrée passe par le chemin commun, sans changer ce qu'il
fait : mêmes contrôles (nom, prénom, adresse déjà prise, classe inconnue,
doublon dans le fichier, compte de service), même écriture, rien de
supprimé. Il déclare ses champs par leur nom — **NOM, PRÉNOM, CLASSE, MAIL**
— et gagne la grille et le XLSX. Les fichiers déjà en usage, qui portent ces
en-têtes, se lisent tels quels.

Toute action d'import à venir emprunte ce chemin.

## 7. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | `read-excel-file` sur un vrai classeur du centre : lecture, poids ajouté au navigateur |
| 2 — le chemin commun | lecture CSV et XLSX, reconnaissance des en-têtes, déclaration, grille, vérification et enregistrement ; éprouvés à part |
| 3 — la rentrée | l'import de la rentrée sur le chemin commun, sans rien changer de ce qu'il écrit |
| 4 — recette | un fichier CSV et un XLSX, en-têtes dans le désordre, une colonne manquante, une classe fautive corrigée dans la grille ; téléphone et poste |

## 8. À trancher

1. **Enregistrer** : seulement les lignes sans reproche, comme aujourd'hui —
   les autres restent dans la grille —, ou tout ou rien ?
2. **Les candidats** : un import à créer dans ce chantier, ou l'exemple d'une
   action sans champ d'identification, pour plus tard ?
3. **Le XLSX** : la première feuille suffit-elle ?
