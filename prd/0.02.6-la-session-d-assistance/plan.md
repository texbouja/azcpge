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

Depuis la fiche d'une personne (SIS › Inscriptions), `sisadmin@` choisit
**Voir comme**. Le serveur ouvre, dans un emplacement de compte à part (le
socle en gère déjà plusieurs : « Changer de compte »), une session au nom de
la cible, avec les identifiants de `sisadmin@`.

- **Un bandeau permanent** : « Assistance — vous voyez comme X », et
  **Terminer**, qui ferme l'emplacement et rend la session de `sisadmin@`.
- **Bornée** : une heure, puis elle se ferme d'elle-même ; elle meurt aussi
  avec le navigateur (le cookie d'emplacement n'a pas de durée).
- **Lecture seule** dans le SIS et le LMS : toute route d'écriture refuse une
  session d'assistance (la garde la reconnaît au `%` de l'identifiant).
  Sinon Stalwart attribuerait à l'élève ce que `sisadmin@` aurait fait.
- **Tracée** : ouverture et fin, dans `traces`, au nom de `sisadmin@`, la
  cible nommée.
- **Visible de la personne** : sa fiche (*Ma fiche*) montre les sessions
  d'assistance ouvertes sur son compte — quand, par qui.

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
personne fiable** (Sadik) : le périmètre évite la lecture par accident, la
trace et la visibilité rendent compte, la confiance fait le reste.

## 6. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la porte | *Voir comme* sur une fiche, pour `sisadmin@` seul ; la session ouverte dans un emplacement à part ; le bandeau et *Terminer* ; l'heure de vie |
| 2 — la lecture seule | les routes d'écriture du SIS et du LMS refusent une session d'assistance |
| 3 — le périmètre | le rail d'une session d'assistance : SIS et LMS seulement |
| 4 — la trace | ouverture et fin tracées ; *Ma fiche* montre les sessions ouvertes sur soi |
| 5 — les comptes de démonstration | un compte fictif par rôle, avec ses données ; *Voir comme* les propose en tête |
| 6 — FOUNDATIONS et recette | l'amendement de la décision 8 ; la recette sur téléphone et poste |

## 7. Ce qu'on ne fait pas

- **Pas de mot de passe « maître » dans l'environnement** : la session
  s'ouvre avec les identifiants de `sisadmin@`, déjà connecté ; rien ne se
  stocke de plus.
- **Pas d'assistance pour un autre rôle que `admin`** : ni le superStaff ni
  le staff n'ouvrent la session d'un autre.
- **Pas d'écriture au nom d'autrui**, même pour « réparer » : on voit, puis
  on corrige avec sa propre session.

## 8. À trancher

1. **L'accord de la personne.** Proposé : **aucun accord préalable** — la
   fonction est confiée à une personne fiable ; la personne est informée
   après coup, sur sa fiche. L'autre voie : l'utilisateur accorde lui-même un
   accès d'une heure depuis son menu, et `sisadmin@` ne peut rien sans cet
   accord.
2. **Le second facteur de `sisadmin@`** (encore en attente, 0.20) : une fois
   posé, l'identifiant `cible%sisadmin@` par mot de passe seul sera refusé
   (402). Il faudra vérifier comment Stalwart v0.16 combine `impersonate` et
   TOTP, ou prévoir un mot de passe d'application réservé à l'assistance.
3. **Les données fictives du lot 5** : maintenant, ou avec 0.10.2.
