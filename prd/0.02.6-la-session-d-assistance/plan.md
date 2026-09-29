# 0.02.6 — La session d'assistance

## 1. Le besoin

Quand quelqu'un signale un problème, l'administrateur applicatif doit **voir
ce que cette personne voit** : ses écrans, ses cours, ses colles, avec ses
droits à elle. Il faut pouvoir le faire pour **un rôle** (« que voit un élève
de MP2 ici ? ») et pour **un compte précis** (« que voit Adam HOSSINI ? »).

`sisadmin@` a déjà presque tous les droits, mais **pas les mêmes vues** : il
ne lit pas, par exemple, les publications de groupe du LMS, qui ne
s'ouvrent qu'aux membres. Voir *avec les droits de l'autre* est donc une
autre chose que voir *avec plus de droits*.

La fonction est indispensable (Sadik, 29 sept.). Les règles se réécrivent
s'il le faut : c'est le besoin du métier qui décide, pas une règle posée
avant que le problème se présente.

## 2. Ce qui est vérifié sur le serveur posé

- Le rôle `admin` porte la permission Stalwart `impersonate` (accordée le
  17 sept., 0.02 : « assistance d'incident, usage tracé »).
- Avec **son propre mot de passe**, `sisadmin@` ouvre une session Stalwart au
  nom d'un autre compte : identifiant `cible%sisadmin@mpstar.ma`. La session
  est **celle de la cible** — son nom, ses comptes, ses rôles, ses groupes.
  Un mauvais mot de passe rend 401. Éprouvé sur un compte jetable (29 sept.).
- Bulwark (fork amont) sait déjà monter une telle session dans l'interface
  (`/api/auth/impersonate`), mais à partir d'un jeton signé par une
  plateforme tierce et d'un mot de passe « maître » dans l'environnement. Ici,
  pas de plateforme ni de mot de passe stocké : c'est `sisadmin@`, connecté,
  qui ouvre la session avec ses propres identifiants.

## 3. La règle qu'il faut réécrire

FOUNDATIONS, décision 8 : « L'administration administre, elle ne lit pas :
aucun accès aux contenus d'autrui hors d'un partage visible. » Entrer dans la
session d'un élève, c'est pouvoir lire son courrier et ses fichiers.

**Amendement proposé** — à ajouter à la décision 8 :

> Sauf la **session d'assistance** : l'administrateur applicatif, personne de
> confiance désignée, peut voir le socle *comme* un compte, pour comprendre
> ce que ce compte signale. Elle est tracée, visible de la personne
> regardée, bornée dans le temps, et en lecture seule.

## 4. Deux gestes

### 4.1 Voir comme un rôle — des comptes de démonstration

Un compte fictif par rôle : élève, professeur, colleur extérieur, staff,
superStaff. Ils portent des données fictives (classe, cours, colles) et ne
contiennent le contenu de personne. `sisadmin@` y entre sans formalité.

Ils servent aussi la recette (0.22, lot 10) et le développement local
(0.10.2, qui prévoit déjà des données fictives).

### 4.2 Voir comme un compte précis — la session d'assistance

**Rien sans l'accord de la personne** (Sadik, 29 sept.). Celle qui signale
un problème **ouvre elle-même un accès d'assistance**, depuis son menu de
compte : pour une durée qu'elle choisit (une heure par défaut, un jour au
plus), et qu'elle peut retirer à tout moment. L'accès se note en base, au
nom de la personne ; la trace le garde.

Tant qu'un accès est ouvert, et seulement alors, `sisadmin@` choisit
**Voir comme** depuis la fiche de la personne (SIS › Inscriptions) ; le
serveur refuse sinon, quoi que dise l'écran. Le serveur ouvre, dans un emplacement de compte à part (le
socle en gère déjà plusieurs : « Changer de compte »), une session au nom de
la cible, avec les identifiants de `sisadmin@`.

- **Un bandeau permanent** : « Assistance — vous voyez comme X », et
  **Terminer**, qui ferme l'emplacement et rend la session de `sisadmin@`.
- **Bornée** : par l'accès que la personne a ouvert — la session se ferme à
  son échéance, ou dès que la personne le retire ; elle meurt aussi avec le
  navigateur (le cookie d'emplacement n'a pas de durée).
- **Lecture seule** dans le SIS et le LMS : toute route d'écriture refuse une
  session d'assistance (la garde la reconnaît au `%` de l'identifiant).
  Sinon Stalwart attribuerait à l'élève ce que `sisadmin@` aurait fait.
- **Tracée** : ouverture et fin, dans `traces`, au nom de `sisadmin@`, la
  cible nommée.
- **Visible de la personne** : son menu montre l'accès en cours et son
  échéance ; *Ma fiche* garde les sessions ouvertes sur son compte — quand,
  par qui, combien de temps.

## 5. Le périmètre, et sa limite dite franchement

Ce qui gêne, c'est le contenu **personnel** : le courrier, les contacts,
les fichiers à soi, l'agenda personnel. Le SIS et le LMS, eux, sont des
contenus **institutionnels** : l'élève sait que ses professeurs et
l'administration les voient.

La session d'assistance **montre le SIS et le LMS** ; le rail n'y propose ni
Messagerie, ni Contacts, ni Fichiers, ni Calendrier.

**La limite** : depuis 0.05, le navigateur parle directement à Stalwart avec
les identifiants de la session. Cacher un module est donc un fait
d'**interface**, pas une barrière : techniquement, qui opère la session
pourrait lire le courrier de la cible. Aucune barrière serveur n'est
possible sans refaire passer le courrier par le socle (ce que 0.05 a retiré
pour de bonnes raisons). C'est pourquoi la fonction est **confiée à une
personne fiable** (Sadik) : le périmètre évite la lecture par accident,
l'accord de la personne la prévient, la trace et la visibilité rendent
compte, la confiance fait le reste.

**Une barrière serveur a été cherchée, et elle n'existe pas dans Stalwart
v0.16** (journal, 29 sept.) : un mot de passe d'application sait se priver
de la lecture du courrier, mais Stalwart **refuse tout mot de passe
d'application** — et toute clé d'API — pour ouvrir la session d'un autre,
même sans restriction. Seul le mot de passe principal du compte le permet.
À revoir à chaque montée de version de Stalwart.

## 6. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — l'accord | dans le menu de compte, *Autoriser l'assistance* : une durée, l'échéance affichée, *Retirer* ; l'accès en base, tracé |
| 2 — la porte | *Voir comme* sur une fiche, pour `sisadmin@` seul et tant qu'un accès est ouvert ; la session dans un emplacement à part ; le bandeau et *Terminer* ; la fin à l'échéance ou au retrait |
| 3 — la lecture seule | les routes d'écriture du SIS et du LMS refusent une session d'assistance |
| 4 — le périmètre | le rail d'une session d'assistance : SIS et LMS seulement |
| 5 — la trace | ouverture et fin tracées ; *Ma fiche* garde les sessions ouvertes sur soi |
| 6 — les comptes de démonstration | un compte fictif par rôle, avec ses propres données de démonstration ; *Voir comme* les propose en tête, sans accord à demander |
| 7 — FOUNDATIONS et recette | l'amendement de la décision 8 ; la recette sur téléphone et poste |

## 7. Ce qu'on ne fait pas

- **Pas de mot de passe « maître » dans l'environnement** : la session
  s'ouvre avec les identifiants de `sisadmin@`, déjà connecté ; rien ne se
  stocke de plus.
- **Pas d'assistance pour un autre rôle que `admin`** : ni le superStaff ni
  le staff n'ouvrent la session d'un autre.
- **Pas d'écriture au nom d'autrui**, même pour « réparer » : on voit, puis
  on corrige avec sa propre session.

## 8. Tranché (Sadik, 29 sept.)

1. **L'accord de la personne** : requis. Elle ouvre l'accès elle-même, pour
   une durée, et peut le retirer (lot 1).
2. **Un mot de passe d'application pour l'assistance** : voulu, surtout s'il
   n'ouvre pas la boîte — **impossible dans Stalwart v0.16**, qui ne l'accepte
   pas pour la session d'un autre (§ 5). L'assistance s'ouvre avec le mot de
   passe principal de `sisadmin@`, que la session du socle porte déjà.
3. **Les comptes de démonstration** : leurs propres données, sans lien avec
   0.10.2.

## 9. Reste ouvert

- **Le second facteur de `sisadmin@`** (en attente, 0.20) : une fois posé,
  le mot de passe seul ne suffira plus à ouvrir l'assistance (402). À
  vérifier au lot 2 : comment Stalwart v0.16 combine `cible%maître` et le
  code TOTP.

**Plan accordé le 29 sept. 2026 ; exécution différée.**
