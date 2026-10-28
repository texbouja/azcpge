# 0.90.2 — Journal

## 28 oct. 2026

**Question — réponses de Sadik (28 oct.).** L'élève choisit son encadrant
parmi les professeurs de Maths et Physique de son niveau ; le professeur
accepte ; pas de plafond ; le choix reste libre jusqu'à une date ; la
direction lit et corrige, sans plus ajouter d'encadrant.

**Question — la date.** Lecture de l'agent : la clôture de la première
échéance du concours de la classe (l'Étape 1 SCEI, 5 févr. 14 h pour MP*,
MP1, MP2) ; sans échéance du concours (les MPSI), le choix reste ouvert.
Une échéance du centre précède (« titre et motivation », 10 janv.) : elle
ne ferme rien. À confirmer.

**Contradiction — rien à reprendre.** En ligne au 28 oct. : aucun sujet
encadré, aucun encadrant ajouté, aucune demande. Le changement de modèle
ne déplace aucune donnée.

**Chemin écarté — la recette par *Voir comme*.** Il exige l'accord
d'assistance de la personne regardée (0.16.2), et la démonstration n'est
plus en base. Les gestes sont éprouvés en base, dans une transaction
annulée (`scripts/az/tipe-epreuve-encadrement.ts`) ; les écrans de l'élève
et du professeur, au téléphone, sur la réponse de la direction refaite
(`tutoriel-du-temps-captures.ts tipe`). Reste à voir avec un vrai élève et
un vrai professeur.

**Contradiction — l'effacement de `tipe_encadrants` refusé.** La migration
`DROP TABLE` (vide, plus lue depuis la bascule du 28 oct.) a été refusée
par la garde de l'agent. Retirée du dépôt pour qu'aucun passage de
migrations ne l'applique en silence ; la table reste, sans usage, avec sa
déclaration dans `db/schema/tipe.ts`. À passer avec l'accord de Sadik.
