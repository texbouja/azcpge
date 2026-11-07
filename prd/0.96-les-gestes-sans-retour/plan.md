# 0.96 — Les gestes sans retour

Sadik, 31 oct. 2026 :

> « Beaucoup d'opérations dans la plateforme sont irréversibles et ne
> laissent aucun recours à l'utilisateur en cas d'erreur de manipulation.
> Fais un inventaire. Pour les opérations qu'on peut revertir, ajoute un
> moyen de le faire. Pour celles irréversibles de nature, ajoute un écran
> d'avertissement. »

Périmètre : les modules du socle — SIS, LMS, Mur, identité. Le courrier et
*Files* (Bulwark) ont leur corbeille.

## 1. Les deux moyens

- **Défaire** : après le geste, une notification « Fait — **Annuler** »,
  trente secondes, avec une croix pour la fermer aussitôt (Sadik, 31 oct. :
  « 8 secondes, c'est trop peu ») ; l'erreur se rattrape après. C'est le moyen de tout ce
  qui se reconstruit à l'identique. Une suppression garde sa confirmation
  (Sadik, 25 oct. : « tout bouton qui supprime confirme ») : *Annuler* s'y
  ajoute, il ne la remplace pas.
- **Avertir** : avant le geste, un écran qui dit ce qui va se passer — et
  **à qui**, quand un courrier part — et un bouton qui le nomme. Seul ce qui
  ne se défait pas y passe : un écran de trop use l'attention qu'il faut
  aux autres.

## 2. L'inventaire (relevé du 31 oct.)

Relevé par les routes qui effacent, retirent ou écrasent (23 `DELETE`, et les
`POST`/`PUT` qui envoient, closent ou remplacent), puis par les boutons qui
les portent.

### 2.1 Déjà réversibles par le geste inverse — rien à ajouter

| geste | écran | pourquoi |
| --- | --- | --- |
| Retirer / poser une règle | Emploi du temps | la pile *Annuler la dernière action* (0.03.2) |
| Retirer ma validation | Conseils | valider à nouveau |
| Dépublier un colloscope | Colloscope | *Publier* le rétablit (et prévient de nouveau : voir 2.3) |
| Retirer un DS des Devoirs | Agenda | *Publier* |
| Retirer de l'encadrement TIPE | TIPE | recocher |
| Valider l'appel | Appel | l'appel se corrige |
| Retirer un marque-page | Liseuse | le reposer |
| Retirer une ligne d'un formulaire (affectation, droit, rubrique, créneau, matière d'une grille) | formulaires | rien n'est écrit avant *Enregistrer* |
| Changer la grille d'une colle | Évaluer | confirmé (0.22.12) |

### 2.2 Réversibles, sans moyen de revenir — **à défaire**

| geste | écran | ce qui se perd aujourd'hui | le moyen |
| --- | --- | --- | --- |
| Retirer une annonce | Mur | la ligne reste, datée ; rien ne la rétablit | *Annuler* la rétablit |
| Retirer un article, un tutoriel | Blog | idem | *Annuler* le rétablit |
| Supprimer une tâche personnelle | Mes tâches | effacée, sans confirmation | la confirmation, puis *Annuler* la recrée à l'identique |
| Lever une absence | Absences | la ligne et son motif, effacés | *Annuler* la repose, motif compris |

### 2.3 Irréversibles par nature, sans avertissement — **à avertir**

| geste | écran | pourquoi il ne se défait pas |
| --- | --- | --- |
| Publier un colloscope | Colloscope | un courrier part à chaque colleur et à chaque groupe |
| Publier le programme de colle | Programme de colle | un avis part aux élèves |
| Inviter une personne, ou un lot | Fiche, grille | un courrier d'invitation part à chacune |
| Envoyer une demande de rectification | Devoirs | le message part |
| Clore une réclamation | Réclamation | une réclamation close ne se rouvre pas |
| Importer un colloscope | Colloscope | les feuilles **remplacent** le colloscope de leur classe |

### 2.4 Irréversibles, déjà avertis — à relire

Supprimer une publication du LMS, une période de l'Agenda (ses séances, et
les notes d'un DS), un barème, une proposition de sujet, une pièce du cahier,
un dépôt de planche, une planche de la banque, une simulation, une pièce de
TIPE ; clore une évaluation de colle, clore une cohorte ; publier les
rapports de colle ; réinitialiser un mot de passe ; importer des notes (un
aperçu, puis *Enregistrer* — et un motif quand elles sont rendues). Chacun
confirme déjà ; le lot 3 vérifie que l'écran **dit la conséquence**, et pas
seulement « Êtes-vous sûr ? ».

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **l'inventaire** | ce plan |
| 2 — **défaire** | *Annuler* après les quatre gestes de 2.2 |
| 3 — **avertir** | l'écran d'avertissement des six gestes de 2.3 ; les textes de 2.4 relus — celui de la suppression d'une période dit désormais ce qu'elle retire |
| 4 — **recette** | au bureau et au téléphone, geste par geste |

## 4. Hors de ce chantier

- Une corbeille commune à tout le socle : les gestes de 2.2 sont peu
  nombreux, l'*Annuler* immédiat suffit.
- L'historique des notes saisies (qui a changé quoi) : une autre question.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« recette ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
