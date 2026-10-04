# 0.10.3 — Les sauvegardes

Premier chantier de l'ordre tiré de l'audit 0.40 (synthèse, § 8) : ce qui
bloque une production. **Aujourd'hui, rien n'est sauvegardé chaque nuit, et
rien ne quitte la machine.** Un disque perdu, un serveur perdu, une fausse
manœuvre sur la base : le centre perdrait tout ce qui s'est passé depuis la
dernière sauvegarde faite à la main — et celle de Stalwart date du 1ᵉʳ oct.

Dans la dizaine de l'infrastructure, après `0.10.1` (le poids des bascules)
et `0.10.2` (la séparation dev/prod).

## 1. Ce qu'il faut sauvegarder

| quoi | ce qu'on perdrait | taille au 3 oct. |
| --- | --- | --- |
| **la base du SIS et du LMS** | inscriptions, notes, absences, emploi du temps, colles, rapports, publications, comptes et rôles | 20 Mo |
| **Stalwart** | le courrier, les agendas, les contacts, **le Drive du centre — toutes les pièces du LMS** —, les *Files* de chacun | 82 Mo |
| **l'atelier** | les projets LaTeX des professeurs | 43 Mo |
| **les réglages du socle** | les préférences de chacun, la configuration du tableau de bord | quelques Ko |
| **le coffre** | les secrets sans lesquels rien ne redémarre | quelques Ko |

Le code, lui, est déjà sauf : la forge en garde la copie.

## 2. Comment

**Chaque nuit, une sauvegarde de tout**, dans cet ordre :

- **la base** : comme aujourd'hui avant une migration, un vidage qu'on
  restaure à l'identique — éprouvé par l'audit (0.40, H) ;
- **Stalwart, service arrêté** : sa base ne se copie fidèlement qu'à
  l'arrêt (documentation de la version posée). L'arrêt dure **moins d'une
  minute**, la nuit ; un courrier qui arrive à ce moment est simplement
  réessayé par l'expéditeur — c'est la règle du courrier, rien ne se perd ;
- **l'atelier** et **les réglages**, de même.

**Puis une copie hors de la machine, chiffrée**, que seul le centre sait
ouvrir : chez un tiers, la sauvegarde n'est qu'un bloc illisible. Elle
ne garde que ce qui a changé d'une nuit à l'autre, ce qui la rend petite.

**Ce qu'on garde** (proposé) : chaque nuit des sept derniers jours, chaque
semaine des deux derniers mois, chaque mois de l'année scolaire.

**On ne sait pas qu'une sauvegarde marche tant qu'on ne l'a pas
restaurée.** Chaque mois, la dernière se restaure sur l'environnement
d'essai, et on compare : mêmes comptes, mêmes notes, mêmes courriers. Un
échec sonne sur le téléphone, comme les alertes du disque.

## 3. Ce qu'on ne fait pas

- **Pas de sauvegarde sur le poste de Sadik** : tout se fait depuis le VPS
  (Sadik, 3 oct.).
- **Pas de copie en clair hors de la machine**, jamais.
- Les anciennes copies de septembre (d'avant 0.15, à `root`) ne sont pas
  reprises : elles décrivent un annuaire qui n'est plus (0.40, H5) — leur
  sort revient à Sadik.

## 4. À trancher

1. **Où va la copie hors de la machine ?** Un stockage d'objets chez un
   hébergeur (celui du VPS, ou un autre), quelques euros par mois pour ces
   volumes. Le choix a une portée légale : ce sont des données d'élèves
   (loi 09-08) — même pays que le VPS, ou au Maroc ?
2. **L'heure de l'arrêt nocturne de Stalwart** : *proposé* 2 h 30 — une
   heure où personne n'écrit, et avant la copie des rôles (3 h 30), qui
   écrit dans Stalwart. La place de 3 h 15 est occupée par la sauvegarde de
   l'ancien MPStar, qui échoue chaque nuit et doit partir (0.40).
3. **La durée de garde** du § 2.
4. **La clé de chiffrement** : elle doit vivre ailleurs que sur le VPS,
   sinon perdre le VPS fait perdre la clé avec la sauvegarde. Le coffre-fort
   de Sadik (envisagé pour les secrets, 0.40) en serait le lieu.

## 4 bis. Tranché (Sadik, 4 oct.)

- **La copie hors de la machine attend la nouvelle infrastructure.** La
  production quittera ce VPS (0.10.2) ; décider d'un tiers, d'un pays et
  d'une clé pour une machine qu'on s'apprête à quitter serait refaire le
  travail. Les points 1 et 4 du § 4 passent à 0.10.2, avec le lot 2.
- **L'heure et la garde** (points 2 et 3) sont celles qui tournent depuis le
  3 oct. : 2 h 30 ; sept nuits, huit semaines, un an.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — chaque nuit | la base, Stalwart (service arrêté), l'atelier, les réglages, dans un volume de la machine ; une alerte si une nuit échoue |
| ~~2 — hors de la machine~~ | **porté par la migration (0.10.2)** — § 6 |
| 3 — la restauration éprouvée | la dernière sauvegarde restaurée sur l'essai, comparée ; une fois par mois, d'elle-même |
| 4 — recette | une nuit réelle, une restauration réelle, une alerte réelle |

## 6. La clôture

Le chantier se ferme sur ce qui tourne : **chaque nuit**, la base, Stalwart,
Overleaf et les réglages dans `sauvegardes-nuit`, une alerte si une nuit
échoue ; **chaque mois**, la dernière nuit restaurée à part et comparée. La
copie hors de la machine n'est pas un reste de ce chantier : elle appartient
à la migration (0.10.2, § 8). Tant qu'elle n'existe pas, un disque perdu
reste une perte — c'est le risque accepté jusqu'à la migration.
