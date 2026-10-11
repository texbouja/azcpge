# 0.34 — Journal

## 2026-10-11

**Contradiction.** *Prévenir* sur une publication d'activité n'envoie rien
aux membres : `envoyerAvis` (`lib/lms/publications.ts`) ne lit que
`lms_publications_classes`, jamais `lms_publications_cohortes`, alors que
`lms-formulaire.tsx` offre la case aux deux. Le lot 5 doit couvrir les
cohortes (membres + animateurs, via `destinatairesDesCohortes`), sinon le
Flux d'une activité resterait vide.

**Contradiction.** `staff` n'a aucune ligne RBAC `lms` (0047, « sans LMS »)
et 0.23 § 4 fait du superStaff un spectateur du LMS. Le draft ouvre
*Nouvelle annonce* aux deux : droit `annoncer` neuf, staff limité à la
section *Annonces* ; questions 5 du plan.

**Question** (§ 9 du plan, six points). Réponse de Sadik, même jour : les
six propositions retenues telles quelles — Flux = courrier ; activité formée
annoncée ; pas de lecture par les autres professeurs de la classe ; courrier
toujours ; superStaff commente tout, modère les siennes ; retrait par
l'auteur.

**Chemin écarté.** Donner `consulter` au staff pour l'entrée au LMS : toutes
les routes `lms/consulter` lui auraient été ouvertes (portée vide, mais
surface large). Retenu : `annoncer` seul ; `/api/lms/cours` rend au staff une
barre vide (`murSeul`), `exigerLeMur` accepte `consulter` ou `annoncer`.

**Chemin écarté.** Pagination du Flux par curseur d'instant (`emise_le <
avant`) : `timestamptz` garde la microseconde, l'ISO du navigateur la
milliseconde — des lignes se perdaient entre deux pages. Retenu : rang
(`offset`), dédoublonnage par id côté client.

**Chemin écarté.** Recopier le titre et la description d'une publication
(ou le nom d'une activité) dans `lms_annonces.titre/texte` : contraire à
« Données et présentation ». Retenu : `titre`/`texte` nuls hors `libre` et
`cours` (contrainte `lms_annonces_ecrite`), lus à l'affichage
(`vuesDesAnnonces`). Changé dans 0126 avant tout passage en base.

**Chemin écarté.** `lecteurDe` dans `lib/lms/annonces.ts` : il tirait
`acces.ts`, qui tire `publications.ts`, qui tire `annonces.ts` (avis de
publication) — un cycle. `lecteurDe` vit dans `mur-route.ts` ;
`annonces.ts` ne dépend que du schéma.

**Contradiction.** Le draft range les professeurs « par matière » ; la
matière d'un professeur n'existe que par ses `affectations` de l'année. Un
colleur sans affectation n'apparaît donc pas dans *Nouvelle annonce*. À
revoir à la recette si Sadik veut y voir les colleurs.

**Chemin écarté.** Reprendre tel quel le geste de `formulaire-cohorte`
(cocher une classe ne coche aucun élève) : une annonce va d'ordinaire à la
classe entière, et la classe cochée en entier est ce qui la garde pour les
arrivants. Cocher un groupe coche ses personnes.

**Ordre de passage.** 0126 doit passer **avant** la bascule : sans les
tables, `POST /api/lms/annonces` (bouton d'un cours) envoie ses courriers
puis échoue sur `emettre` (503 après envoi).
