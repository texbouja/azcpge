# 0.11 — Refactorisation des classes

Le premier chantier de la série des refactorisations couplées (`prd/README.md`) :
un changement de structure qui traverse plusieurs modules du SIS déjà posés —
inscriptions, notes, absences, attributs — pour les réunir en une seule vue.
**Ce n'est pas la réécriture d'un écran existant** : « Classes » n'a
aujourd'hui aucune existence propre en code (§1), il n'y a donc rien à
retoucher. C'est une vue neuve, qui se pense pour elle-même, construite
au-dessus de calculs déjà éprouvés ailleurs.

**Une clause sur la forme, pas seulement le fond.** Ce plan en porte une que
je néglige d'habitude, occupé que je suis par ce qui se calcule plus que par
ce qui se montre : **la présentation de cet écran compte autant que ses
données.** Les cartes qu'on construit ici seront reprises telles quelles,
plus tard, comme **« Ma Fiche »** — l'écran où un élève verra ses propres
notes, ses absences, ce qui le concerne. Un écran plat, en tableau de
formulaire, qu'on montre à la scolarité ne coûte rien ; le même écran montré
à un jeune qu'on n'a pas envie de décevoir en coûte davantage. Le lot ne se
dit pas livré sur la seule bascule fonctionnelle : il lui faut une relecture
visuelle dédiée, qui juge la hiérarchie de l'information — ce qu'on voit
d'abord, ce qui attend un dépli — pas seulement l'exactitude des chiffres.
Cela ne contredit rien de ce qui est déjà posé (l'écran ne commente pas ce
qu'il fait, le style reste sans prose narrative, `AGENTS.md`) — ça en relève
l'exigence : une hiérarchie visuelle claire est ce qui **remplace** la prose
qu'on s'interdit, pas un supplément qu'on y ajoute. Et la règle du
responsive vaut ici deux fois plutôt qu'une : un élève regarde son téléphone,
pas un poste de bureau.

## 1. Ce qui existe, et ce qui n'existe pas

**« Classes » n'est pas un écran : c'est une portée.** Chaque classe du
centre ouvre, dans la barre latérale, le même écran — *Inscriptions* —
filtré sur elle (`ecranDeClasse`, `components/sis/nomenclature.tsx`). Ce
qu'on y voit est un tableau : nom, classe, rang, statut, invitation, compte.
Une ligne par élève, six colonnes, rien de plus. **Il n'y a donc pas de
composant « Classes » à faire évoluer** — seulement un filtre posé sur
*Inscriptions*, l'écran qui sert par ailleurs à toute la base des personnes
(candidats, élèves, enseignants, administration) et qui vient d'être remis
en tête de la barre latérale, le 22 sept. 2026, comme porte d'entrée de
toute nouvelle information. Ce chantier ne modifie pas ce composant : il
construit, à côté, l'écran que « Classes » n'a jamais eu.

**La table avait un sens tant que le SIS ne savait rien faire d'autre** :
pas de notes, pas d'absences, pas de fiches d'attributs à consulter en
contexte. Ce n'est plus vrai. Le SIS sait aujourd'hui produire, pour un
élève donné : son identité et ses coordonnées (`personnes`, `attributs`), sa
grille de notes par matière (le même calcul que *Moyennes* et le bulletin,
lots 4 et 9), son bilan d'absences (le même calcul que l'écran *Absences*).
Trois écrans séparés portent chacun un morceau de ce que la scolarité — et
maintenant le professeur (§2) — voudrait voir d'un coup, sur un seul élève,
sans naviguer entre eux. La classe devient la **porte d'entrée** vers tout ce
que la base sait d'un élève.

## 2. Une carte par élève — et elle ne montre pas la même chose à tous

**L'écran s'organise par classe**, une entrée par classe dans la barre
latérale, et gagne un filtre par nom — nécessaire dès qu'une classe dépasse
une vingtaine d'élèves. **C'est cette organisation elle-même qui justifie le
nom : « Classes ».** Elle n'est pas qu'un habillage — c'est elle qui fait
qu'un professeur, en s'y présentant, ne voit que ses classes et personne
d'autre (§ ci-dessous) : le regroupement est le mécanisme, pas seulement le
titre.

**Chaque élève y tient une carte, pliable**, mais **son contenu dépend de qui
la regarde.**

**Scolarité, direction, administration — la carte entière.** Fermée, elle
montre ce qu'on cherche d'un coup d'œil : un nom, une moyenne, un signal s'il
y a quelque chose à voir (une absence non justifiée qui traîne, une matière
sans note). Dépliée, trois sections :

- **identité et contact** — ce que `personnes` et les attributs déjà
  déclarés portent : adresses email, téléphone, et les informations des
  parents qui existent aujourd'hui (profession des parents, notamment) ;
- **la grille des notes** — un DS par colonne, une matière par ligne, à la
  manière du bulletin : c'est le même calcul (`grillesDesMoyennes`,
  `moyennesDeLaGrille`), lu pour un seul élève plutôt que pour une classe
  entière ;
- **les absences** — justifiées et non justifiées, le même calcul que
  l'écran *Absences* (`etatDeLAbsence`).

**Le professeur — les mêmes grilles, une information de plus.** Il voit déjà,
ailleurs, les moyennes et les absences de ses classes (règle 29, *Moyennes*,
*Absences*) : rien de nouveau à autoriser de ce côté, la carte ne fait que
les réunir sous le nom de l'élève plutôt que de les laisser dans trois
écrans. **Ce qui est réellement neuf, c'est l'adresse email du centre de
l'élève** — qu'il pouvait de toute façon deviner (elle suit le format du
centre) — présentée sous une forme commode : un lien, non un `mailto:`
externe, qui ouvre le module Mail du socle sur un nouveau message déjà
adressé. Envoyer un message individuel à un élève fait partie de ses
prérogatives ; ce qui manquait n'était pas le droit, c'était la commodité.
**Ni téléphone, ni informations des parents** : ces coordonnées restent à la
scolarité.

**L'élève — rien, dans cet écran-ci.** La carte se construit pour être
reprise telle quelle dans **« Ma Fiche »**, un chantier à part (§4). Il n'a
aujourd'hui aucun accès à « Classes », et ce chantier ne le lui donne pas :
il reçoit sa propre fiche plus tard, pas une vue sur les classes des autres.

**La carte prévoit ce qu'elle ne porte pas encore.** Un historique de colles
(chantier 0.06, pas construit) et un sujet de TIPE y trouveront leur place
plus tard, sans reprendre la carte : elle est construite pour accueillir une
section de plus, pas pour être refaite à chaque nouvelle donnée disponible.

### Une classe reste une classe, pour tout le monde

Le professeur n'a aujourd'hui aucune route vers l'écran `inscriptions` : ce
chantier lui en ouvre une, et **elle doit rendre exactement ce que
l'organisation par classe promet — ses classes, pas les autres.**
`GET /api/sis/classes`, qui remplit la barre latérale, rend aujourd'hui
toutes les classes du centre sans distinction, parce que seuls des rôles à
portée entière (`staff`, `superStaff`, `admin`) pouvaient jusqu'ici
l'atteindre ; son propre commentaire dit déjà « la classe est une portée »,
mais rien ne l'impose encore en code. **La liste des classes et la carte par
élève se bornent donc par la portée de l'appelant** (`porteeDeLaPersonne`,
déjà la mécanique de *Moyennes* et du conseil) — pas une décision à
part, la condition pour que le nom « Classes » continue de dire ce qu'il dit
une fois le professeur admis.

## 3. Ce qui se réutilise — rien ne se calcule deux fois

Rien de ce qui alimente une carte n'est un calcul neuf :

| section | vient de |
| --- | --- |
| identité, contact | `personnes`, `attributs` / `attributs_definitions` |
| grille de notes | `lib/sis/moyennes-en-base.ts`, `lib/sis/moyennes.ts` — déjà éprouvés par *Moyennes* et le bulletin |
| absences | l'écran *Absences* et `etatDeLAbsence` |
| carte entière ou bornée | `portee.toutes` (staff/superStaff/admin) contre `portee.enseigne` (professeur) — déjà le distinguo de `grillesDesMoyennes` et de `chargesDuConseil` |

La seule chose neuve est la **lecture par élève** de ce que ces modules
savent déjà rendre par classe ou par trimestre — un filtre de plus sur des
requêtes qui existent, pas une nouvelle table. Même l'accès du professeur
reste la même action RBAC que la scolarité (`inscriptions consulter`) : ce
qui distingue les deux cartes est décidé en code, sur la portée, exactement
comme *Moyennes* décide déjà `regleLesCoefficients` ou `filtreOuvert`.

## 4. Ce qu'on ne fait pas

- **« Ma Fiche ».** L'écran élève qui réutilisera ces mêmes cartes est un
  chantier à part, qui viendra une fois celui-ci vécu en situation réelle
  avec la scolarité et les professeurs. On construit ici pour que la reprise
  soit directe, pas pour l'anticiper en double.
- **L'historique des colles et le sujet de TIPE.** Prévus dans la carte
  (§2), mais rien à afficher tant que le chantier 0.06 n'a pas produit de
  données et qu'aucun champ TIPE n'existe en base.
- **Un nouveau chantier pour un champ manquant.** Ce chantier ne suppose pas
  qu'il manque une information — il présente ce qui existe. Mais si la
  relecture (clause de forme, en tête) en découvre une vraiment utile — un
  contact d'urgence dédié, par exemple —, elle **entre par Inscriptions**,
  l'écran fait pour ça (`attributs_definitions`, le formulaire d'édition de
  la personne) : ce n'est pas un nouveau chantier à ouvrir, c'est ce que
  cet écran sait déjà faire.
- **Refaire le tableau d'Inscriptions.** Ce chantier construit la carte à
  côté ; il ne touche l'écran `inscriptions` que si un champ manque
  réellement à y ajouter (point précédent) — jamais pour changer sa table.

## 5. Ce qui reste à trancher

Rien n'attend d'arbitrage avant de commencer. Le nom (« Classes », justifié
par l'organisation elle-même) et le périmètre RBAC (une seule information de
plus pour le professeur, la même action que la scolarité) sont tranchés
ci-dessus.
