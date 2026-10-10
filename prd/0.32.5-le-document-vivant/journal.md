# 0.32.5 — journal

## 10 oct. 2026

**Contradiction** : 0.32.4 (Sadik, le même jour) publiait une copie figée ; Sadik change d'avis — le document publié est le document enregistré, rendu à la volée.

**Relevé** : un seul document publié en copie figée (0.32.4) : *DS 2*, de boujaida.sadik@ (une pièce `.md`, un compagnon). Les compagnons (`lms_pieces.rattachee_a`) restent pour lui ; rien ne les crée plus.

**Relevé** : la lecture au nom de l'auteur suit ce que fait déjà la banque (`lib/lms/banque.ts`, `jetonAuNomDe`) ; l'élève n'a aucun droit sur les Files du professeur.

**Relevé** (recette en ligne, par *Voir comme*) : éditeur — la frappe ne touche pas Files (serveur inchangé), le point paraît ; rechargée, la page rouvre le brouillon ; `Ctrl+S` l'enregistre, le point part. Fil d'Ariane : la liste du dossier, document courant marqué ; au téléphone, la barre passe à la ligne. Publication liée : l'élève DÉMO ouvre le document dans la page (`…/p/<id>/d/<lien>`), rail et barre latérale en place, au poste et au téléphone ; image servie par le socle, 3 formules, PDF composé ; « Séance 2 » enregistrée par le professeur, lue par l'élève à l'ouverture suivante. Publication supprimée : 0 lien en base. Données de recette détruites.

**Relevé** : l'élève DÉMO lit le document lié, quand il ne lisait aucune pièce (0.32.4, classe sans groupe Stalwart) : le socle lit au nom de l'auteur, sans partage.

**Contradiction** : dans l'éditeur, l'image restait un nom. Deux causes : la visionneuse lisait les images par le client JMAP du navigateur (sous *Voir comme*, celui du compte de recette) — elles passent désormais par le socle (`/api/lms/contenu/<id>/fichiers/<nom>`) ; et, depuis 0.32.3, un bloc n'était remplacé que si sa **source** changeait — une image ou un type d'encadré arrivés après le premier rendu restaient invisibles. La clé d'un bloc est maintenant son rendu.

**Contradiction** : le Contenu du professeur DÉMO portait `Recette fluidité.md (2)`, `Recette riche.md (2)` — invisibles dans l'éditeur. `nomLibre` ajoutait le numéro après l'extension : un document créé sous un nom pris cessait d'être un `.md` (et une pièce `essai.txt (2)` perdait son genre). Le numéro va avant l'extension ; les restes détruits.

