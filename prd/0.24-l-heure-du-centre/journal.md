# Journal — 0.24, l'heure du centre

## 30 sept. 2026 — l'ouverture

**Contradiction — les navigateurs et Stalwart n'ont pas tzdata 2026c.**
Recette de 0.23 (lot 2) : un commentaire et une publication de la même
minute, 20:47 et 21:47. Node et le conteneur (tz 2026c) : 20:48 à
Casablanca ; Chromium 147 : 21:48. Sadik signale le même écart au
calendrier. Mesure sur un compte jetable de rôle staff (le seul qui écrit
dans un calendrier), détruit ensuite : Stalwart rend `utcStart` 08:00Z pour
un 8 h flottant, 07:00Z pour un 8 h `Africa/Casablanca` le 5 oct. — sa base
est périmée elle aussi.

**Chemin écarté — une base de fuseaux embarquée** (polyfill `Intl`) pour
que tout instant s'affiche juste, courrier compris : une dépendance lourde
pour un écart que la mise à jour des navigateurs efface. On retire la
conversion là où l'heure est murale, et le serveur convertit le reste.

## 30 sept. 2026 — Stalwart et tzdata

**Question → réponse (Sadik)** : monter Stalwart pour guérir les événements
créés au calendrier ? Relevé : v0.16.24 (27 sept.) embarque les mêmes bases
de fuseaux que v0.16.19 — `chrono-tz` 0.10.4 (juillet 2025), `jiff-tzdb`
0.1.8 —, antérieures à tzdata 2026c. « On attend la mise à jour tzdata. On
reste sur la version actuelle de Stalwart. » Un événement créé au
calendrier garde son heure de trop d'ici là.

## 31 oct. 2026 — le correctif de Stalwart existe, dans la v1.0

**Question → réponse (Sadik)** : vérifier si Stalwart a publié le correctif
qu'on attend ; le calendrier montre toujours des heures décalées.

**Contradiction — l'entrée du 30 sept. sur `jiff-tzdb`.** Elle disait
`jiff-tzdb` 0.1.8 antérieure à tzdata 2026c : c'est faux. Le changelog de
jiff porte sa base à 2026c dès la 0.2.32 (8 juil. 2026) ; `jiff-tzdb` 0.1.8
(9 juil.) l'avait donc. La base périmée qui décide est celle de
`chrono-tz` 0.10.4 (juil. 2025, aucune version depuis), qu'emploie la
bibliothèque calendrier de Stalwart, `calcard` 0.3.x.

**Relevé des versions publiées** (`Cargo.lock` de chaque étiquette) :

| Stalwart | `calcard` | fuseaux |
| --- | --- | --- |
| v0.16.24 (la nôtre) à v0.16.27 | 0.3.14 | `chrono-tz` 0.10.4 — périmée |
| v1.0.0 (26 oct.), v1.0.1 (28 oct.) | 0.4.0, 1.0.1 | `jiff` 0.2.38, tzdata 2026e — à jour ; `chrono-tz` retiré |

Le correctif n'est donc que dans la v1.0. Elle ne se monte pas sur place :
nouvelle disposition de la base, réglages renommés, données à migrer par
l'outil de Stalwart (notes de version, « Upgrading from 0.16 »).

**Ce qui est encore décalé, et ce qui ne l'est pas** : les séances que le
socle pousse sont flottantes (`timeZone: null`, lot 1) — à l'heure. Ce qui
porte `Africa/Casablanca` — un événement créé au calendrier — garde l'heure
de trop de Stalwart jusqu'à la v1.0.

**Question → réponse (Sadik)** : « On attend encore que la v1.0 soit mieux
testée. » Puis, sur la création d'événements flottants : « Voir peut-être
un fuseau décalé en dehors du Maroc est-il pire que de le voir sûrement
tout le temps depuis le Maroc ? » Retenu : le formulaire du calendrier crée
et réenregistre les événements **sans fuseau**, à l'heure saisie, comme les
séances. Une invitation reçue hors du Maroc se lit à l'heure locale du
destinataire : le moindre mal.

**À la migration vers Stalwart v1.0** : rendre au formulaire le fuseau de
l'utilisateur, et rendre leur fuseau aux événements flottants créés
d'ici là — hors des calendriers des séances (diffuseur@, groupes de
classe), qui restent flottants par principe.

**Contradiction — les séances une heure trop tôt (Sadik, capture du 31 oct.,
semaine du 2 nov.).** Le cours de MP2 de 8 h s'affichait à 7 h. La base
SIS dit 8 h ; Stalwart garde `start` 08:00, `utcStart` 08:00Z — mais
**omet `timeZone`** d'un événement qui n'en a pas. Le calendrier ne tenait
pour flottant que `timeZone === null` : l'événement repassait par
`utcStart` et la conversion du navigateur. Absent vaut `null` en
JSCalendar : un événement sans `timeZone` est flottant.
