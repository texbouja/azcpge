# 0.02.4 — affecter un professeur : plan

0.02.3 montre ce qu'un professeur enseigne, sans permettre de le corriger —
je l'avais renvoyé à 0.03. Sadik objecte, et son objection est meilleure :
**inscrire un professeur sans pouvoir dire ce qu'il enseigne, c'est une
inscription à moitié faite.** Personne d'autre ne le pourra, ni maintenant ni
plus tard, parce qu'aucun autre écran ne s'en occupe.

## 1. Ce qu'on fait

**Affecter un professeur, depuis sa fiche.** Une matière, les classes où il
l'enseigne — et autant de fois qu'il enseigne de matières, ce qui arrive
déjà : un professeur du centre en a deux.

**Les matières deviennent une liste du centre.** Elles sont aujourd'hui du
texte libre. Ce n'était sans conséquence que tant que personne ne les
saisissait : à partir du moment où un écran les propose, « Maths » et
« Mathématiques » deviennent deux matières, et l'emploi du temps les traitera
comme deux. Toutes les autres listes de cette base sont fermées et vérifiées
une à une ; la matière était la dernière exception, et c'était la plus exposée.

Elle reste **extensible par le centre**, comme les champs du métier : ouvrir
une matière ne demandera pas de déploiement.

## 2. Ce qu'on ne fait pas

- **L'emploi du temps.** Une affectation dit *qui enseigne quoi, où*. Elle ne
  dit pas *quand* — c'est 0.03, et c'est elle qui s'appuiera là-dessus.
- **Retirer l'ancienne colonne de texte.** Supprimer une colonne est
  destructeur et mérite son propre passage (règle AGENTS) : la nouvelle forme
  s'installe à côté, l'ancienne se retire plus tard.
- **Affecter un élève à une matière.** Un élève suit la classe, pas la
  matière ; c'est la classe qui porte son programme.

## 3. Les lots

**Lot 1 — les matières deviennent une liste.** Les dix matières enseignées
cette année entrent comme vocabulaire du centre ; les affectations s'y
rattachent. Aucune n'est perdue, aucune n'est renommée.

**Lot 2 — affecter depuis la fiche.** La fenêtre d'un professeur gagne ses
affectations : une matière, les classes cochées, et de quoi en ajouter une
seconde. Réservé à qui peut écrire sur les inscriptions — superStaff et
l'administration. Le geste est tracé, comme les autres écritures.

**Lot 3 — recette et clôture.** Par rôle sur le socle en ligne, téléphone,
bascule, tag, publication, section d'état.

## 4. Ce qui reste à trancher

**Rien de bloquant.** Un choix a été fait sans être demandé, et il se défait
d'un mot s'il ne convient pas : *les matières sont une liste fermée plutôt que
du texte libre*. La raison est celle de tout le reste de cette base — un
vocabulaire ouvert dérive dès qu'on le saisit — mais c'est un arbitrage, et il
appartient à Sadik.

## 5. État à la livraison — 19 sept. 2026

*Ajoutée à la clôture ; le plan ci-dessus n'est pas réécrit (prd/README).*

**Un professeur s'affecte depuis sa fiche.** Une matière, les classes cochées,
et autant de matières qu'il en enseigne. Éprouvé en ligne sur un cas réel :
cinq affectations ramenées à trois, une classe nouvelle ajoutée, une seconde
matière créée — puis tout rétabli à l'identique.

**Les matières sont une liste du centre**, dix lignes tirées de ce qui
s'enseigne réellement. Une matière hors programme est refusée en nommant son
champ : c'était tout l'objet de fermer ce vocabulaire avant de l'exposer.

**La trace dit le mouvement, pas seulement qu'il a eu lieu** :
`affectations 2026-2027 : 5 → 3`.

**Ce qui reste pour plus tard**, et qui est noté plutôt qu'oublié : la colonne
de texte des matières survit à côté de la liste, parce qu'une suppression est
destructrice et mérite son propre passage.

## 6. Après l'étiquette — corrections du 19 sept.

*Trois corrections sont venues **après** le tag `v0.02.4`, de la relecture de
Sadik. Le tag n'a pas été déplacé : il marque ce qui a été livré à cet
instant, et une étiquette qui bouge est une étiquette qu'on ne peut plus
croire. C'est ici que la suite se lit.*

**Le statut de cursus se présumait.** Une deuxième année sans mention
s'affichait `3/2` — le cas le plus fréquent. Mais un élève peut intégrer le
centre directement en `3/2`, `5/2` ou `7/2`, et une présomption montrée comme
un fait devient indiscernable d'une saisie. Elle est retirée.

**Le champ existait mais mentait deux fois** : il portait encore l'ancien
libellé « Rang de concours », et s'affichait même en première année, où le
statut se lit de la classe. Corrigé.

**L'administration se voyait proposer une moyenne du bac.** La fonction qui
dit à qui un champ s'applique ne connaissait que deux natures — enseignant, et
tout le reste en élève. Le statut *administration*, créé au chantier
précédent, n'y avait jamais été nommé. Il y est, et une épreuve vérifie qu'il
voit exactement ce que voit un professeur.

**Et « Arabe » perdait la moitié du nom** de « Culture arabe et traduction » :
`CAT`, comme `HGG` et `SI`.

## 7. Ce qu'on fait des cent deux inscriptions sans statut

Retirer la présomption a laissé **102 inscriptions de deuxième année sans
statut de cursus**. Aucune ne le portait auparavant : ce qui change est qu'on
ne prétend plus le savoir.

**On ne les remplit pas d'office**, et la raison n'est pas la prudence : une
valeur posée en masse deviendrait indiscernable d'une valeur dite par la
scolarité, et personne ne saurait plus lesquelles ont été vérifiées. On aurait
troqué cent deux cases vides contre cent deux cases douteuses.

**On ne peut pas non plus les déduire** : le centre n'a qu'une seule année
d'inscriptions, aucune personne n'en a deux, et le parcours qui dirait qui
redouble n'existe pas dans le métier.

**On donne donc l'outil plutôt que la valeur** : la grille d'une classe gagne
un filtre de statut, avec une entrée *à préciser*. La scolarité pose la
question qu'elle se pose vraiment à la rentrée — « de qui ne sait-on pas
encore ? » — et travaille la liste jusqu'à ce qu'elle soit vide. C'est plus
lent qu'un `UPDATE`, et c'est la seule façon d'obtenir une donnée à laquelle
on puisse se fier.
