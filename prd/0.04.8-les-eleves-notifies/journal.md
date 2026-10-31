# Journal — 0.04.8

## 31 oct. 2026

**Contradiction — le lot 4 de 0.04.7 attendait encore.** Le rapport du jour
le montre : sans « Prévenir », une publication ne prévient personne, et le
nouveau système n'a rien gardé. Ce chantier en porte la part qui touche les
élèves ; le reste du lot 4 demeure.

**Question → réponse (Sadik)** : les recommandations du rapport — marquer
les liens d'avis, compter les arrivées par un avis — entrent dans ce
chantier.

**Vérifié sur la base, sans rien envoyer** : MP2, 29 élèves ; une activité
de 89 membres et 3 animateurs, 89 notifiés ; trois professeurs nommés, aucun
notifié ; filière MP 176 élèves, ECS 19, tous 195. La métrique `query`
d'Umami 3.4.0 répond depuis le socle (200).

**Chemin écarté — recetter en publiant pour de faux.** Une publication
d'essai sonnerait chez de vrais élèves : la recette attend une publication
réelle.

**Question → réponse (Sadik)** : « En application (tardive), la plateforme
doit notifier sur les publications de ces dernières 24 heures. » La tâche
`notifier-le-retard` (`?heures=`, 24 par défaut) reprend ce qui a paru, selon
la même règle ; à blanc d'abord, puis pour de vrai.

**Contradiction → réponse (Sadik)** : la tâche à blanc ne trouvait aucun
élève pour trois sujets — CCMP 2020, 2022 (PSI) et 2024 (PC) : la filière
d'un sujet est celle du concours, et le centre n'a que des MP et des ECS.
Retenu : un sujet notifie les élèves MP ; un sujet ECS, les élèves ECS.

**Appliqué, 31 oct., 18 h 02** : `notifier-le-retard --pour-de-vrai` — les
deux publications du LMS (29 élèves de MP2 chacune) et les quatre sujets
CCMP Maths 2 (176 élèves MP chacun) : 762 notifications gardées, 176
élèves. 37 d'entre eux ont un appareil rattaché (27 par Google, 8 par
Apple, 3 par Windows) ; les autres liront la cloche à leur prochaine
visite.

**Contradiction — des appareils refusent.** Pendant l'envoi : 14 refus de
Google (403), 16 d'Apple (400). Un 403 de Google dit d'ordinaire un
abonnement pris avec une autre clé VAPID ; Apple n'est pas un objectif
(0.04.7). Ces appareils ne s'effacent pas (seuls 404 et 410 effacent) :
à examiner — combien d'appareils, et lesquels se réabonnent d'eux-mêmes.

**Question → réponse (Sadik)** : « Oui, procède au réabonnement pour tout
le monde. » Un abonnement ne se refait que dans le navigateur. Relevé
d'abord : le relais est verrouillé sur le nôtre, et sa clé VAPID est celle
du socle (empreintes égales) ; le navigateur ne se rattache qu'en vérifiant
la clé. La cause des 403 n'est donc pas la clé du relais, et le journal ne
gardait que le statut. Fait :

- **une génération d'abonnement** (`azcpge.push.generation`) : à sa
  prochaine ouverture de la plateforme, chaque navigateur qui a activé les
  notifications abandonne son abonnement, le détache du socle, en prend un
  neuf et le rattache — une fois ;
- un appareil que son service refuse (400, 403) s'efface, comme un appareil
  disparu (404, 410) : il ne servirait plus ;
- le refus se journalise avec son motif et l'appareil : la prochaine
  publication dira pourquoi.

**Limite** : un élève qui n'ouvre pas la plateforme garde son ancien
abonnement — et, s'il est refusé, son appareil s'efface au premier envoi ;
il ne reçoit plus rien jusqu'à sa prochaine visite, où il se réabonne.

**Contradiction — « Le serveur n'a pas confirmé l'inscription » (Sadik, au
téléphone, 31 oct. au soir).** L'activation attend que Stalwart vérifie
l'abonnement « courrier » hérité de Bulwark. Son compte portait deux
abonnements JMAP non vérifiés : celui du téléphone, et celui d'un poste du
30 oct., que le relais ne connaissait plus (404). Stalwart ne vérifie que
le plus ancien non vérifié d'un compte, une fois par minute : le périmé
bloquait tout. Le code ne l'effaçait pas, parce qu'il rangeait le 404 du
relais avec les pannes de réseau (« inconnu »). Notre relais est verrouillé
par l'admin : un 404 dit un appareil disparu — état `absent`, désormais
effacé. Sur la soirée, une seule inscription sur une cinquantaine avait
reçu son code.

**Contradiction — le texte de Bulwark dans l'invitation.** Les libellés de
l'invitation (« nouveaux courriers », « relais push Bulwark ») n'avaient pas
été réécrits quand 0.04.7 a changé le chemin des notifications. Réécrits ;
« Bulwark » devient « AZcpge » partout, sauf l'application mobile Bulwark
Mail, qui est un produit tiers.

**Contradiction — le fuseau du rapport des consultations.** Le centre est à
UTC+0 le 31 oct. (`Africa/Casablanca`) : le rapport avait ajouté une heure
à toutes les heures. Les délais et les comptes restent justes.
