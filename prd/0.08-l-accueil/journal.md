# Journal — 0.08

## 2 nov. 2026

**Question — huit points avant tout code** (plan, § 7) : le nom, la
connexion, l'entrée au téléphone, les messages, la tâche du jour d'un
élève, le bandeau, réagir depuis le fil, la fenêtre. Posées à Sadik.

**Contradiction — l'accueil à la connexion.** Depuis le 4 oct., la
plateforme rouvre le dernier écran ouvert ; Sadik veut l'Accueil après la
connexion.

**Réponses — le nom et la connexion.** L'écran n'est nommé nulle part dans
l'interface ; « mur » renvoyait aux réseaux sociaux, pas à notre module.
La connexion mène désormais à l'accueil : la règle du 4 oct. (rouvrir le
dernier écran) change. Restent six questions (plan, § 7).

**Réponses — les six dernières.** Au téléphone, une icône maison à côté de
la cloche ; le courrier seul, en attendant le retour des Discussions ; pour
l'élève, DS et colles du jour et devoirs à rendre ; le bandeau : vignette
de photo (vide pour l'heure), nom, statut, classes, un bouton Paramètres —
les compteurs et la date que le plan proposait n'y entrent pas ; le fil
mène sans réagir ; sept jours.

**Chemin écarté — tout le fil composé au serveur.** Mes tâches tient sa
règle dans sa route (`/api/sis/taches`), comme les colles de l'élève : les
recopier dans `/api/accueil` ferait deux règles pour une chose. Le serveur
compose les publications et les annonces ; le navigateur lit les tâches et
les colles par leurs routes, comme il lit déjà le courrier.

**Contradiction — les « devoirs à rendre » d'un élève.** Le travail à faire
et son échéance (`travailPour`) vivent dans le cahier de textes, que les
élèves ne lisent pas (Sadik, 1ᵉʳ oct.). Aucune donnée ne les porte à
l'élève : le fil n'en montre pas. Question à poser à Sadik.

**Chemin écarté — charger les entrées plus anciennes.** Le plan (lot 5)
l'annonçait ; la fenêtre de sept jours, que Sadik a fixée, le contredit.
Seul le trait de la dernière visite reste.

**Contradiction — l'épreuve ne voit ni élève ni professeur.** Le compte de
recette n'a pas de fiche : il n'a ni classes, ni colles, ni tâches de
professeur. Éprouvé le 2 nov. (direction, au bureau et au téléphone) : la
connexion mène à l'accueil ; le logo et la maison y ramènent ; le bandeau,
*Aujourd'hui*, *Récemment* (publications, annonces) ; le courrier lu par
JMAP (aucun non lu de la semaine : le fil l'exclut à raison). Une annonce
d'activité paraissait sans titre : corrigé. Reste à voir un élève et un
professeur, chez eux.
