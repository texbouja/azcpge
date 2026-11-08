# Azcpge — fondations

Le fork du webmail Bulwark qui devient le socle du centre : courrier,
calendrier, contacts, et les modules **`sis`** et **`lms`**, sous un seul
hôte. Fork **AGPL-3.0** (la licence du projet original, lignée MIT conservée
dans `NOTICE`) — un choix assumé d'open source. **Next.js est la seule voie
de développement** : rien de ce qu'on écrit ne sort de cet arbre.

- **Référence canonique** : l'org `bulwarkmail` (`github.com/bulwarkmail`),
  plus large que le seul webmail.
- **Clone officiel suivi** : `/home/ubuntu/bulwark/webmail`, tag **1.9.2**.
- **Ce dépôt** : `/opt/azcpge`, copie de travail — `origin` = la forge
  `github.com/texbouja/azcpge`, `upstream` = le dépôt canonique — exposé sur
  **`az.mpstar.ma`**.

L'étude de faisabilité qui a donné ce document est archivée dans
`docs/etude-0.10/`. Ce qui y est établi ne se lit pas ici de nouveau ; ce
document porte les arbitrages.

## La publication

La forge `texbouja/azcpge` est la **mémoire hors-machine** du socle : la
seule copie distante d'un travail qui, sinon, ne vit que dans une machine. Un
chantier achevé est **poussé jusqu'au bout** — un commit de clôture sur la
forge fait partie de l'achèvement, et l'achèvement n'est jamais oublié de la
forge. Rythme proposé : au plus tard au dernier lot d'un chantier ; chaque
lot qui se montre, et chaque bascule, s'y poussent aussi — une machine n'a
pas d'autre copie. Les commits locaux restent un par étape (AGENTS.md) ; la
publication ne les réécrit pas, elle leur donne un au-delà.

## L'hôte et l'identité

Le point d'entrée est **`mpstar.ma`**, un seul hôte, qui expose une page
d'accueil avec un **menu de connexion**. `sis.` et `lms.` n'apparaissent pas
en sous-domaines : les modules maison vivent sous l'hôte unique, comme les
modules de Bulwark n'ont pas de sous-domaine.

L'identification est **de notre main, écriture comprise** : le courtier —
Authentik — n'est pas repris (surdimensionné, et les rôles derrière un
abonnement), et l'identification ne se confie plus à Stalwart, qui n'est pas
fait pour identifier d'autres applications : sa logique de sécurité est la
sienne et change avec ses versions (chantier 0.15, 1ᵉʳ oct. 2026).

- **tout ce qui se voit vit dans le fork** (Next.js) : landing, login, menu,
  session, écrans `sis`/`lms` ;
- **le socle atteste, et il porte les rôles.** Il tient l'identité —
  comptes, mots de passe, TOTP, clés d'accès, comptes Google liés — et les
  rôles du centre (`eleve`, `tutor`, `staff`, `superStaff`, `admin`), par
  Better Auth, sur la base du SIS ;
- **le socle est le fournisseur d'identité (OIDC) du centre.** Stalwart et
  Overleaf sont ses clients : ils reçoivent un jeton signé par le socle et
  le vérifient par ses clés publiées. Stalwart ne voit plus un mot de passe ;
- **le navigateur ne parle qu'au socle.** Le courrier passe par lui, qui
  relaie JMAP vers Stalwart avec le jeton de qui agit ;
- **les comptes naissent de l'inscription**, jamais d'une première
  connexion : le socle crée la boîte dans Stalwart dès l'inscription. Un
  compte Google **se lie** à un compte existant, jamais par l'adresse.

Répartition de la divergence des méthodes : **le socle arbitre *comment* on
est venu** (mot de passe, TOTP, clé d'accès, Google) ; **Stalwart ne voit
qu'une seule méthode** — l'annuaire OIDC du socle. Jamais deux méthodes
permanentes chez Stalwart : les changements de méthode se font par
**basculement**, pas par coexistence. **Une seule porte de côté, nommée** :
le mot de passe d'application, créé par le compte depuis le socle et limité
au courrier, pour un client classique (IMAP, SMTP) — Stalwart reste un
serveur de courrier qu'on peut joindre sans le socle.

**Stalwart voit qui se connecte.** Derrière le socle, il reçoit l'adresse
réelle par `X-Forwarded-For`, posée depuis nginx et jamais depuis le client,
et bannit par elle ; son HTTP n'est joignable que par nginx et le socle.

**Les machines agissent au nom d'un compte du centre.** Une tâche sans
personne derrière (un rappel, une diffusion) est une tâche **du socle**, qui
se délivre un jeton au nom de `sisadmin@` : aucun compte de service, aucun
mot de passe dans un script.

**Une exception, parce que le besoin l'a exigée : `diffuseur@`** (0.03.8,
30 oct. 2026). Le calendrier de chacun — l'emploi du temps d'un professeur,
les colles d'un groupe — doit être à lui seul, et aucun compte du centre
n'atteint les comptes personnels. `diffuseur@` porte ces calendriers et
les partage, en lecture, à qui ils concernent ; le socle y écrit en son
nom, par un jeton qu'il se signe, dans une tâche. Il n'a ni mot de passe
ni autre droit que d'écrire et partager ses propres calendriers (rôle
`diffuseur` dans Stalwart). La règle précédente reste la règle ; celle-ci
dit ce qui est.

**Les capacités administratives s'accordent, elles ne se statuent pas.**
Stalwart n'a pas de type de compte « administrateur » : depuis v0.16
l'administration **est** du JMAP, et un compte ordinaire portant un rôle dont
les permissions `sys*` couvrent un objet le modifie par la même porte et la
même session que son courrier. Les rôles Stalwart portent les noms des rôles du
SIS (`staff`, `superStaff`) et les seules capacités nécessaires à leurs tâches.
**Le socle est l'autorité des rôles ; Stalwart en garde une copie** que le
socle seul écrit, à chaque jeton, à chaque changement et chaque nuit — jamais
l'inverse, et jamais un autre compte.
**Aucun compte d'administration unique ; aucun compte de service** — un tel
compte serait un compte privilégié re-nommé, que 0.02 de cpge avait déjà
supprimé.

## Les droits

**Deux plans, jamais confondus.**

- **Ce que l'application montre** — quel écran, quelle action, pour quel rôle —
  vit dans la **base du module** (invariant `0.00`). C'est le RBAC du SIS.
- **Ce que le compte peut dans Stalwart** — écrire un groupe, créer un compte —
  est porté par les **permissions `sys*`** d'un rôle Stalwart. Deux plans
  alignés par convention de nom, jamais l'un recopiant l'autre.

Le partage, lui, n'est pas un droit de rôle : c'est une **ACL** ou une
**ressource de groupe** — l'appartenance suffit.

**L'administrateur voit pour corriger** (amendé le 4 oct. 2026, chantier
0.02.7 ; remplace « l'administration administre, elle ne lit pas », posé
par 0.21). FOUNDATIONS ne pouvait pas prévoir l'évolution qu'impose le
besoin métier : l'admin doit pouvoir voir pour éventuellement corriger, de
son propre compte ou d'un compte impersonnalisé (*voir comme*, ci-dessous).
Il voit ce que voit la direction. Les espaces entre professeurs restent
fermés à l'une et à l'autre (0.20, 0.21).

**L'auteur ferme sa publication à la direction** (amendé le 2 nov. 2026,
chantier 0.20.7). Une publication du LMS est l'œuvre de son auteur : il
peut la fermer à la direction — et à l'administrateur, qui voit ce qu'elle
voit. Ses élèves la lisent ; qui l'atteint à un autre titre (sa classe, un
droit nommé) aussi. Ouverte par défaut. Le Mur n'est pas concerné : y
publier est un partage voulu.

**Et voir comme** (amendé le 3 oct. 2026, chantier 0.16 ; le 4 oct. 2026,
chantier 0.02.7). L'admin peut voir le socle *comme* un compte qui le lui a
permis, pour comprendre ce qu'il signale et le corriger : l'accord vient de
la personne, pour une durée qu'elle choisit et qu'elle retire ; la session
est tracée, visible de la personne, bornée par l'accord ; **chaque
écriture s'y trace au nom de l'admin**, et **sans accès au courrier, aux
contacts, à l'agenda ni aux fichiers personnels — refusé au serveur**, par
le relais JMAP du socle, non caché à l'écran. Les comptes de
démonstration, qui ne portent le contenu de personne, s'ouvrent au
superStaff et à l'admin sans formalité.

**Un départ ferme la connexion, pas les données.** Le compte de qui part —
élève ou professeur — reste, fermé à la connexion : ses données et ses
partages continuent de servir. **Les données d'un élève sont la
responsabilité du centre** (précisé le 8 nov. 2026) : son départ n'en
efface rien — il peut demander ses bulletins des années plus tard. Un
remplaçant a son propre espace ; il n'hérite de rien.

**Ce qu'un professeur publie au LMS lui appartient** (amendé le 8 nov.
2026, chantier 0.42 ; arbitré le 3 nov., borné au LMS le 7 nov.). Le
professeur est tenu de publier pour ses élèves ; ce qu'il publie vit chez
lui, dans *Mes publications*, partagé à son public, et il le retire en le
supprimant. « La plateforme n'est au final pas un site web qui offre du
contenu et le pérennise, c'est un espace de communication qui s'appuie sur
les us du métier au quotidien, et dans le métier, un prof n'est pas obligé
de fournir son cours à la direction. » **Un professeur qui part emporte ce
qu'il a retiré, sans condition ; ce qu'il laisse survit à son départ** et
devient la propriété d'un compte de service, servi au nom du service aux
élèves. Son remplaçant n'en hérite pas : il le lit comme les élèves, sans
le modifier. **Le Mur est à la plateforme** : on y publie par choix, et ce
qui y paraît ne se retire plus.

## Le temps

**Le temps est déposé dans Stalwart — à l'action, non à l'horloge.** Pour
l'emploi du temps et l'agenda, le SIS devient un **créateur d'événements**,
exactement comme le module calendrier de Bulwark : mêmes canaux, mêmes formes.
Le calendrier d'une classe est une **ressource de son groupe**, visible par la
seule appartenance ; l'EDT et l'agenda ne sont que des formes spécialisées d'un
créateur de calendrier classique, et leurs événements sont **partagés par
nature**.

La base du SIS reste le dépôt du non-temporel ; elle porte aussi l'**intention**
— l'état que la scolarité veut voir. Rien ne remonte à Stalwart sans un geste
explicite de son auteur, et **aucun compte de service** n'agit à sa place. Le
socle devient la **source de vérité sur le temps**.

**Un geste peut porter une échéance.** Programmer une publication est un
geste de son auteur, dont l'effet est différé : le socle l'exécute à l'heure
dite **au nom de l'auteur**, par une clé que celui-ci lui délègue — bornée aux
méthodes utiles, à l'adresse du socle, et datée. Le minuteur n'est écarté que
là où l'intention suffit, comme pour la scolarité ; il revient dès qu'une
fonction en a besoin. C'est le besoin du centre qui décide, dans ce que le
système sait faire.

## La base

La base du SIS et du LMS vit dans **son propre conteneur PostgreSQL**, séparée
de la logique : les vraies données de production ne sont pas mêlées au socle.
L'image se reconstruit et se redéploie sans toucher aux données ; la base, elle,
ne bouge pas.

## Ce qui est établi

- **Image du socle** : `npm ci`, `next build`, runtime standalone
  `node server.js`. Rien d'autre n'est cuit. Un fork est plus qu'un écart
  d'environnement : des **routes d'hôte** — poser `sis`/`lms` comme on pose
  courrier, calendrier, contacts, files, c'est réécrire Bulwark selon notre
  cahier des charges. La voie plugin est écartée : un plugin enrichit un
  module existant, il n'en pose pas de nouveau.
- **Webmail agnostique au stockage** : JMAP seulement ; Stalwart (l'instance
  déjà en service sur `mail.mpstar.ma`) reste le serveur. Les sous-projets
  voisins : `plugins` = borne de l'API, `homeassistant-jmap` = preuve d'un
  consommateur JMAP hors webmail, `relay` = push mobile (éventuel),
  `legacy-proxy` = inutile chez nous (un front JMAP devant un serveur IMAP),
  `dashboard` = interne à l'org, hors champ.
- **Les heures** se stockent en **heure murale** ; aucun code ne porte ni
  n'emprunte de fuseau — le fuseau est une propriété du centre, jamais un
  réglage machine.

## Décisions

| # | Décision |
| --- | --- |
| 1 | Licence AGPL-3.0 (celle du projet original), lignée MIT dans `NOTICE`. |
| 2 | Hôte unique `mpstar.ma` seul ; l'identification s'écrit chez nous. |
| 3 | Le SIS crée ses événements en créateur de calendrier ; le calendrier d'une classe est une ressource de son groupe, visible par appartenance. |
| 4 | Le fork s'appelle `azcpge`, vit dans `/opt/azcpge`, exposé sur `az.mpstar.ma`. |
| 5 | Un chantier achevé se pousse sur la forge `texbouja/azcpge` — au plus tard au dernier lot, chaque lot et chaque bascule si tel est le rythme. |
| 6 | Les capacités administratives de Stalwart s'accordent par rôles `sys*` à des comptes ordinaires ; aucun compte d'administration ni de service. Les rôles ont le socle pour autorité ; Stalwart en porte une copie que le socle seul écrit. |
| 7 | Deux plans de droits : RBAC d'écran dans la base du module, permissions `sys*` dans Stalwart ; le partage est ACL ou ressource de groupe. |
| 8 | L'administrateur voit pour corriger, de son compte ou par *voir comme* (avec l'accord de la personne, sans son courrier ni ses fichiers) : il voit ce que voit la direction ; les espaces entre professeurs restent fermés à l'une et à l'autre, et une publication que son auteur leur ferme aussi (amendé le 3 oct. 2026, chantier 0.16 ; le 4 oct. 2026, chantier 0.02.7 ; le 2 nov. 2026, chantier 0.20.7). |
| 9 | Un départ ferme la connexion, pas les données ; un remplaçant a son propre espace. |
| 8 | Rien ne remonte à Stalwart sans un geste explicite de son auteur : la base SIS porte l'intention. Un geste peut porter une échéance, exécutée au nom de l'auteur par une clé déléguée, bornée et datée (amendé le 23 sept. 2026, chantier 0.20). |