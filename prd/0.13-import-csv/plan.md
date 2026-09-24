# 0.13 — L'import, un seul chemin

Une refactorisation couplée (`prd/README.md`) : elle pose un chemin d'import
unique, que le SIS et le LMS emprunteront partout où l'on importe un tableau.
Le draft le demande : **une fonction pour tous les imports**, un fichier CSV
ou XLSX, des lignes éditables, et l'écriture en base seulement sur geste
explicite, une fois les lignes corrigées.

## 1. Ce qui existe

**Une seule action d'import aujourd'hui** : la rentrée (`/sis/import`). Elle
lit un CSV, rend chaque ligne avec ce qui cloche, puis n'écrit, sur second
geste, que les lignes sans reproche ; elle ne supprime jamais personne. Trois
limites, que ce chantier lève :

- **les colonnes se lisent par position** (`NOM, PRÉNOM, , CLASSE, MAIL`) :
  une colonne déplacée ou ajoutée dans le tableur décale tout ;
- **rien ne se corrige à l'écran** : une ligne fautive se corrige dans le
  fichier, qu'on redépose ;
- **pas de XLSX** : il faut exporter en CSV depuis le tableur.

L'écran Candidats, que le draft cite en exemple, n'a pas d'import aujourd'hui :
ce chantier le crée (§ 7).

## 2. Le chemin commun

Le même pour toute action d'import, dans cet ordre :

1. **déposer** un fichier `.csv` ou `.xlsx` — pour un classeur, **choisir les
   feuilles** à importer parmi celles qui sont encore actives (§ 4) ;
2. **lire les en-têtes** : chaque colonne se reconnaît à son nom, dans
   n'importe quel ordre ; les colonnes en trop sont ignorées. **Une colonne
   demandée qui manque arrête l'import**, avec la liste de ce qui manque —
   rien ne s'ouvre ;
3. **présenter toutes les lignes**, celles en erreur comprises : une carte
   pliable par ligne du fichier (§ 5) ;
4. **vérifier** au serveur, ligne à ligne : les champs d'identification se
   cherchent en base, les autres se contrôlent. Ce qui ne va pas se marque
   **en couleur d'erreur**, sur la carte et sur le champ, sans arrêter les
   autres lignes ;
5. **corriger** dans la carte, et revérifier ;
6. **enregistrer**, par un bouton à part : la seule étape qui écrit. Les
   lignes sans reproche s'écrivent ; celles encore en erreur restent à
   l'écran, en couleur, jusqu'à ce qu'on les corrige (Sadik, 24 sept. : laisser
   la chance de corriger avant d'enregistrer).

Le fichier lui-même ne quitte pas le poste : il se lit dans le navigateur, et
seules les lignes présentées partent au serveur.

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
de bord : `PRÉNOM`, `Prénom` et `prenom` désignent le même champ. Un champ
déclare aussi **ses autres noms** : le classeur du centre écrit `Emails` là
où la rentrée attend `MAIL`.

**La ligne d'en-tête se cherche**, dans les premières lignes de la feuille :
c'est la première qui porte tous les champs demandés. Un classeur réel
commence souvent par un titre (mesuré au lot 1).

**Une date se lit sans fuseau** : une cellule de date arrive du classeur comme
un instant à minuit UTC ; elle se ramène au jour qu'elle nomme
(`AAAA-MM-JJ`), par ses composants UTC, jamais par l'horloge du navigateur.

## 4. Le XLSX

**`read-excel-file`** (MIT, maintenu — dernière version en août 2026) : il
lit un classeur dans le navigateur, sans rien écrire, et rend un tableau de
lignes. Il s'appuie sur `fflate`, déjà présent dans le dépôt, et ajoute trois
petites dépendances. **Mesuré au lot 1** sur `Colloscope.xlsx` (12 feuilles) :
lu en 258 ms ; 53,5 Ko minifié, **17 Ko compressé** dans le navigateur, chargé
seulement à l'ouverture d'une fenêtre d'import.

**Les feuilles** : la fenêtre d'import présente les feuilles du classeur et
l'on choisit celles à importer (Sadik, 24 sept.). Seules les feuilles
**actives** s'y montrent : un classeur garde souvent la trace de feuilles
masquées ou retirées, que l'utilisateur ne voit plus dans son tableur — sept
sur douze dans le colloscope du centre. `read-excel-file` ne dit pas l'état
d'une feuille (mesuré) : il se lit dans le classeur lui-même, `xl/workbook.xml`,
attribut `state` de chaque feuille, par `fflate` — déjà dans le dépôt, quelques
lignes.

Écarté : **`xlsx` (SheetJS)** — la version publiée sur npm est figée à
0.18.5, et ses correctifs de sécurité ne sont distribués que hors du
registre ; **`exceljs`** — vingt mégaoctets et neuf dépendances pour lire un
tableau.

Le CSV reste lu sans dépendance, par le découpage déjà éprouvé du SIS, rendu
commun.

## 5. La présentation : des cartes pliables

**Une seule voie : la carte**, repliée sur une ligne — le nom, l'état en
couleur —, qui se déplie sur ses champs, et un bouton qui ouvre la fenêtre
d'édition. C'est la présentation de l'écran Élèves (chantier 0.11), et elle
généralise la grille éditable que le draft proposait d'abord (Sadik,
24 sept. : « si tu le décides, on peut adopter seulement la deuxième voie »).

Retenue seule, pour trois raisons :

- **le téléphone** : une grille de dizaines de lignes et de cinq champs
  éditables ne tient pas dans un écran de téléphone ; la carte, si ;
- **le nombre de champs** : une action qui en demande beaucoup ne rentre pas
  dans une ligne de grille ;
- **un seul composant**, donc une seule façon d'importer à apprendre.

En tête : le compte des lignes prêtes et en erreur, un filtre **À corriger**
qui ne montre que les secondes, et le bouton **Enregistrer**. Rien n'y
explique ce qu'il fait (`AGENTS.md`).

## 6. La rentrée, migrée

L'import de la rentrée passe par le chemin commun, sans changer ce qu'il
fait : mêmes contrôles (nom, prénom, adresse déjà prise, classe inconnue,
doublon dans le fichier, compte de service), même écriture, rien de
supprimé. Il déclare ses champs par leur nom — **NOM, PRÉNOM, CLASSE, MAIL**
— et gagne les cartes et le XLSX. Les fichiers déjà en usage, qui portent ces
en-têtes, se lisent tels quels.

Toute action d'import à venir emprunte ce chemin.

## 7. Les candidats, un import neuf

**Candidats tient la liste de ceux qui veulent entrer au centre** (Sadik,
24 sept.). Le concours d'accès se tient hors de l'application ; la seule
trace qu'il y laisse est le **rang** du candidat. Un candidat n'a pas de
classe, mais sa ligne en porte le champ : **dès qu'il est renseigné, le
candidat quitte Candidats et entre dans Élèves**.

L'import des candidats est l'exemple d'une action **sans champ
d'identification** — il crée les personnes :

| en-tête | genre | ce qu'il écrit |
| --- | --- | --- |
| NOM | donnée, obligatoire | le nom |
| PRÉNOM | donnée, obligatoire | le prénom ; avec le nom, il forme l'adresse du centre |
| MAIL | donnée | l'adresse personnelle, canal de l'invitation |
| RANG | donnée | le rang au concours d'accès (`rang_admission`) |
| CLASSE | donnée, facultative | vide : la personne entre comme **candidat** ; renseignée : comme **élève**, inscrite dans la classe |

Mêmes contrôles que la rentrée (adresse déjà prise, doublon dans le fichier,
classe inconnue), plus un rang qui doit être un nombre. L'action se loge dans
l'écran Candidats, derrière un bouton **Importer**.

## 8. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | `read-excel-file` sur un vrai classeur du centre : lecture, feuilles actives, poids ajouté au navigateur |
| 2 — le chemin commun | lecture CSV et XLSX, choix des feuilles, reconnaissance des en-têtes, déclaration, cartes, vérification et enregistrement ; éprouvés à part |
| 3 — la rentrée | l'import de la rentrée sur le chemin commun, sans rien changer de ce qu'il écrit |
| 4 — les candidats | l'import des candidats, dans l'écran Candidats |
| 5 — recette | un CSV et un classeur à feuilles masquées, en-têtes dans le désordre, une colonne manquante, une classe fautive corrigée dans sa carte ; téléphone et poste |

## 9. Tranché

Le 24 sept., par Sadik : les lignes en erreur se présentent, en couleur, et se
corrigent avant l'enregistrement ; l'import des candidats entre dans ce
chantier ; la fenêtre d'import choisit les feuilles, parmi les seules
actives ; la présentation peut se réduire aux cartes — retenu.

## 10. La mise à jour par import (lot 6)

**Un second fichier complète ou corrige le premier** (Sadik, 24 sept.) : les
cellules restées vides se renseignent, les erreurs se corrigent ; ce qui
existe se met à jour, ce qui est nouveau s'ajoute.

**Un seul bouton, et chaque carte dit ce qu'elle fera** :

| carte | ce que fait Enregistrer |
| --- | --- |
| **nouvelle** | crée la personne, comme aujourd'hui |
| **mise à jour** | modifie la personne trouvée ; la carte montre la personne et, champ par champ, l'ancienne et la nouvelle valeur |
| **inchangée** | rien ; la carte est grisée |

Un second bouton obligerait à trier le fichier soi-même ; l'application sait
ce qui existe déjà.

**Trois règles :**

1. **Une cellule vide n'efface rien.** Elle dit « pas d'information », jamais
   « à vider » : c'est ce qui permet de compléter sans détruire. Effacer une
   valeur se fait sur la fiche.
2. **La classe ne se change pas par import.** Sans inscription de l'année, la
   classe du fichier inscrit — un candidat devient élève. Déjà inscrite
   ailleurs, la ligne est en erreur (« déjà inscrit en MP1 ») : changer de
   classe touche notes, absences et groupes, et reste un geste de la fiche.
3. **La personne se trouve par le plus sûr de ce que porte la ligne** :
   - le **code d'inscription**, s'il est là ;
   - sinon l'**adresse du centre**, si une colonne `ADRESSE DU CENTRE` la
     donne — `ADRESSE` seule nommerait l'adresse postale, champ du centre ;
   - sinon le **nom et le prénom**, par l'adresse qu'ils forment.

**Les homonymes** (Sadik, 24 sept.) : l'adresse du centre sert à deux choses
— se connecter, et reconnaître la personne. Deux homonymes forment la même
`nom.prenom@`, et une mise à jour par nom confondrait l'un avec l'autre. Le
code d'inscription sépare les deux rôles :

- **reconnaître, c'est le code** : même code, même personne ; un code
  différent derrière la même adresse, c'est un homonyme — une personne
  nouvelle ;
- **se connecter reste l'adresse**, unique : celle d'un homonyme se propose
  suffixée, `elamrani.ali2@`, puis `3`…, montrée sur la carte et modifiable ;
  l'invitation part à cette adresse, l'élève n'a pas à la deviner ;
- **sans code, l'application ne tranche pas seule** : la carte « mise à jour »
  montre la personne trouvée — classe, rang, mail — et un geste la change en
  personne nouvelle, à l'adresse suffixée ;
- **une adresse ne change jamais une fois créée**, même quand le code corrige
  le nom : ce serait changer l'identifiant de connexion et la boîte.

Aujourd'hui, l'adresse d'un homonyme se choisit à la main dans le formulaire
d'Inscriptions ; l'import, lui, ne sait que la refuser (« adresse déjà
prise »).

**Le code d'inscription** (Sadik, 24 sept.) : l'identifiant que le centre
donne à chaque inscrit, qui tient là où un nom porte une faute de frappe. Le
centre ne l'a pas encore transmis ; le champ se prévoit dès maintenant.

- **Il vit dans la base du SIS**, sur la personne, unique et facultatif. Un
  compte Stalwart n'a aucun champ libre où le poser (`describe Account`,
  v0.16.19 : `description` porte déjà le nom affiché).
- **Il est un champ d'identification** dans les imports (`CODE`, `CODE
  INSCRIPTION`) : présent, il désigne la personne, et la ligne peut alors
  corriger son nom et son prénom — jamais son adresse du centre, qui est son
  identité.
- **Il se lit et se corrige sur la fiche**, par ceux qui tiennent les
  inscriptions.
- **Un code déjà porté par une autre personne** met la ligne en erreur.

## 12. Amendement — les champs dans la carte (lot 7)

**Sadik, 24 sept.** : la fenêtre d'édition ne se prête pas à la saisie. Les
imports se présentant toujours en cartes individuelles, les champs s'y
éditent **directement**, sans bouton ni fenêtre.

- **La carte dépliée porte ses champs en saisie** : on corrige là où l'on
  lit l'erreur. La fenêtre d'édition disparaît.
- **La vérification suit la frappe** : à la sortie d'un champ, la ligne
  repart au serveur et revient avec sa nature et ses erreurs — le même aller
  que la correction d'aujourd'hui, sans le geste qui l'ouvrait.
- **La carte repliée reste une ligne** : nom, état en couleur. Une carte
  dont les champs sont peu nombreux — la saisie des notes, 0.13.1 — se montre
  dépliée d'office.
- **Rien ne s'écrit en base sans Enregistrer** : éditer n'enregistre pas.

Retenu pour la même raison que les cartes elles-mêmes : un seul composant,
qui sert l'import comme la saisie, et qu'un téléphone tient.

## 11. État au 24 sept. 2026

**Livré et en ligne** : la mise à jour par import et le code d'inscription
(§ 10) ; le chemin commun (lecture CSV et XLSX, feuilles
actives, en-têtes par nom et alias, cartes, correction, enregistrement), la
rentrée migrée, l'import des candidats. Éprouvé sur le colloscope du centre,
en lecture seule contre la base réelle ; les droits vérifiés en ligne.

**Reste** : le lot 7, les champs dans la carte (§ 12) ; voir l'import à l'écran — cartes, choix des feuilles,
enregistrement — sur téléphone et sur poste, avec un compte `superStaff` ou
`admin`. Aucun compte jetable ne peut porter ces rôles.
