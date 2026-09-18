# 0.02.1 — la session du socle : plan

Bulwark tient le courrier, les contacts et l'agenda d'une personne : peu
d'applications sont plus intimes. Son cycle de session, hérité tel quel de
l'amont v1.9.2, suppose une machine personnelle et un seul compte. Le centre
est l'inverse : **des postes partagés, et plusieurs comptes par personne.**
Ce chantier rend la session du socle sûre dans cet usage-là.

Il s'insère entre `0.02` (en cours) et `0.03` : le troisième segment est
prévu pour ça (`prd/README.md`), et la chronologie prime sur le sujet.

## 1. Le constat — six défauts, tous amont

Établis le 18 sept. 2026 sur l'instance en service, croisés avec le code et
les journaux nginx. **Aucun n'est de notre fait** : `git log 8da218b0..HEAD`
sur `stores/auth-store.ts`, `stores/account-store.ts`, `lib/auth/`,
`app/api/auth/` et la page de connexion ne rend **rien** — le fork n'a jamais
touché ces fichiers. Les quatre sont présents dans l'amont `b526eb14`
(v1.9.2), aux mêmes numéros de ligne.

| # | Défaut | Où |
| --- | --- | --- |
| D1 | Aucune coordination d'authentification entre onglets — `BroadcastChannel` n'y sert qu'aux liens `mailto`, les écouteurs `storage` qu'aux plugins et aux fichiers | absence |
| D2 | Aucune revalidation d'une page restaurée du cache de navigation — `pageshow` / `event.persisted` n'apparaissent nulle part dans l'arbre | absence |
| D3 | Deux chemins de restauration supposent l'emplacement de cookie **0** | `stores/auth-store.ts:1755`, `:2084` |
| D4 | `performFullLogout` supprime `account-storage` quand le registre vit sous `account-registry` ; et `partialize` renvoie `{}`, vidant `auth-storage` à chaque état transitoire | `:667`, `:2212` |
| D5 | Le cookie de session est **persistant, trente jours, sans condition**, et `rememberMe` n'a **aucun effet** sur lui — il ne vit que côté client. Aucune expiration d'inactivité n'existe | `lib/auth/session-cookie.ts:2`, `app/api/auth/session/route.ts:26` |
| D6 | `markSessionExpired()` est **mal orienté** : deux de ses quatre appels sont en fin de chemin de restauration (`:1995`, `:2153`), c'est-à-dire précisément là où D3 fait échouer la restauration. Le message « votre session a expiré » annonce donc souvent **notre propre défaut**, jamais une expiration | `stores/auth-store.ts:1995`, `:2153` |

**D5 aggrave tout le reste.** Un cookie oublié trente jours sur un poste de
salle ne donne pas seulement accès au courrier : il permet d'appeler
`PUT /api/auth/session`, qui **rend le mot de passe en clair** (§ 2, E2c). Une
machine utilisée une fois garde la clé du compte pendant un mois.

**D6 explique le symptôme d'origine.** Sadik décrivait des déconnexions
« parfois avec le texte *Votre session a expiré*, parfois sans ». Les deux
sont maintenant expliquées : **avec** le message quand la restauration échoue
(D3 → `markSessionExpired` en `:2153`) ; **sans** quand une garde de module
appelle `redirectToLogin()` sans rien marquer.

**Le modèle qui rend D1 et D2 graves** : Bulwark est un client JMAP. Le
navigateur détient les identifiants **en mémoire de page** et parle
directement au serveur de courrier — constaté dans les journaux nginx, où
chaque `POST /jmap/` vers `mail.mpstar.ma` porte le compte authentifié. Le
cookie du socle ne sert qu'au socle : **le supprimer ne désarme aucun onglet
ouvert.**

**L'exposition, en une phrase** : sur un poste partagé, l'élève A se
déconnecte, l'élève B appuie sur Précédent, la page revient de son cache avec
son tas mémoire intact — client JMAP vivant, identifiants compris — et B lit
le courrier de A. Ce n'est pas une hypothèse : le comportement a été constaté
par Sadik le 18 sept. sur `az.mpstar.ma`.

**Les symptômes bénins ont la même racine** : les rebonds vers l'écran de
connexion (D3, D4) et l'invite de notifications qui réapparaît malgré un refus
explicite — sa clé est `bulwark.push.onboarding.dismissed.v1.<accountId>`, et
`accountId` est déterministe ; c'est le **compte actif** qui bascule d'un
onglet à l'autre, pas le stockage qui perd.

## 2. Les exigences

Posées par Sadik le 18 sept., puis affinées le même jour par une correction
qu'il apporte lui-même : **fermer un onglet n'est pas se déconnecter.** Chez
les services grand public les deux comportements coexistent — la session
survit à la fermeture d'un onglet, et la déconnexion explicite tue tout,
partout, immédiatement. Le second est bien le comportement standard ; le
premier est une politique, et c'est celle-là que le centre doit refuser.

- **E1 — une seule connexion active, quels que soient les onglets.** Se
  déconnecter d'un onglet déconnecte tous les autres. C'est le standard, et
  Bulwark ne l'a pas parce que sa session n'est pas dans le cookie.
- **E2a — une session déconnectée est irrécupérable**, partout et tout de
  suite : ni par le cache de navigation, ni par un onglet resté ouvert.
- **E2b — une session inactive expire**, décidée par le serveur. C'est
  l'exigence qui attrape le cas de loin le plus fréquent, et que la première
  rédaction d'E2 manquait : **quelqu'un s'éloigne d'un écran resté ouvert.**
  Aucune règle sur la fermeture d'onglet ne le voit.
- **E2c — aucun identifiant ne vit dans le navigateur.** Aujourd'hui
  `PUT /api/auth/session` rend le **mot de passe en clair** au client, qui le
  garde en mémoire de page et le renvoie en Basic à chaque requête. C'est de
  l'architecture, pas de la politique : **E2c est le périmètre de `0.02.2`**,
  pas du présent chantier.
- **E3 — plus de sursaut vers l'écran de connexion.** Ni à l'actualisation,
  ni à l'ouverture d'un écran.

**Pourquoi pas « la session meurt quand le dernier écran se ferme »** —
proposé, puis écarté après discussion : à la fois trop fort et trop faible.
Trop fort, parce que le socle est aussi le webmail personnel des enseignants,
sur un téléphone qui ferme les onglets tout seul — et une mesure qui agace se
fait contourner, en mots de passe notés et en sessions gardées ouvertes
exprès. Trop faible, parce qu'elle ne voit pas celui qui s'éloigne. E2b
attrape les deux cas pour un coût bien moindre.

**E1, E2a, E2b et E3 tiennent dans ce chantier. E2c est `0.02.2`.**

**Et une limite, posée par Sadik en actant le délai : aucune de ces mesures ne
remplace l'habitude de se déconnecter en quittant un poste.** Elles rattrapent
l'oubli, elles ne l'excusent pas — trente minutes, c'est un cours entier
pendant lequel une session reste ouverte. Deux conséquences pour la
conception, et elles sont dans le périmètre :

- **le geste de déconnexion doit être atteignable sans le chercher.** Une
  mesure qui rattrape l'oubli et un geste enfoui dans un sous-menu
  enseignent la mauvaise leçon ;
- **le défaut « poste partagé » (T6.2) rencontre l'habitude là où elle est
  déjà** : le cookie meurt avec le navigateur, donc *fermer le navigateur*
  devient une sortie valide — un geste que les élèves font déjà, et qu'il
  suffit alors de nommer.

**E1 et E2a tranchent une question restée ouverte** : le compte actif
doit-il être propre à chaque onglet (`sessionStorage`) ou partagé ? Propre à
l'onglet rendrait la propagation *plus* difficile. **Il reste partagé, et
devient coordonné.**

## 3. Ce qu'on fait, ce qu'on ne fait pas

**On fait** — quatre mécanismes, dans cet ordre de sûreté :

1. les deux correctifs acquis (D3, D4), isolés et sans risque ;
2. un **canal de session entre onglets** (E1) ;
3. une **revalidation au retour de cache** (E2a) ;
4. un **état persisté cohérent** — un seul détenteur du compte actif (E3) ;
5. une **politique de session** — expiration d'inactivité et choix de la
   machine (E2b, D5), avec l'assainissement de `markSessionExpired` (D6).

**On ne fait pas** — et pourquoi :

- **réécrire l'authentification** : le courtier reste écarté (FOUNDATIONS),
  le fork arbitre *comment* on est venu, Stalwart atteste *qui* ;
- **sortir les identifiants de la mémoire de page** : c'est la définition
  d'un client JMAP ; un jeton OAuth y vivrait pareillement. On borne la durée
  de vie, pas le modèle ;
- **désactiver le cache de navigation** par `Cache-Control: no-store` sur les
  documents authentifiés : c'est le marteau, il coûte le bouton Précédent sur
  toute l'application. Retenu **seulement** si la revalidation ne suffit pas
  (§ 7) ;
- **toucher au SIS** : rien de ce chantier n'entre dans `lib/sis/`,
  `components/sis/` ni `app/api/sis/`. La séparation est une condition du
  reversement amont (§ 6).

## 4. L'architecture de la correction

**Le canal (E1).** Un `BroadcastChannel('bulwark-session')`, ouvert une fois
par onglet, portant des messages typés : `{ type: 'logout', scope: 'all' |
'account', accountId?, origin: <id d'onglet> }`. À la réception, l'onglet qui
n'est pas l'émetteur démonte ses clients JMAP (`client.disconnect()`), évince
son état (`evictAll` / `evictAccount`), efface sa mémoire d'authentification
et va à l'écran de connexion. L'identifiant d'onglet évite la boucle.
**Repli** : `BroadcastChannel` manque sur quelques navigateurs anciens — une
clé `localStorage` dédiée (`bulwark.session.signal`) et un écouteur
`storage` portent le même message, le mécanisme étant déjà employé dans le
dépôt pour le rappel OAuth des plugins.

**La revalidation (E2a).** `window.addEventListener('pageshow', e => …)` :
quand `e.persisted` vaut vrai, la page vient du cache et son tas mémoire est
celui d'avant. Avant de se montrer, elle demande au serveur si sa session
existe encore — `PUT /api/auth/session?slot=<son emplacement>` — et se
démonte si la réponse n'est pas `200`. Le rendu est retenu pendant la
vérification : un écran de courrier ne doit pas s'afficher une seule image
avant d'être révoqué. `visibilitychange` sert de seconde maille pour l'onglet
resté ouvert en arrière-plan.

**Les emplacements (D3).** Les deux appels sans `slot` demandent le cookie 0.
Corriger en deux temps : le chemin hérité (`:2084`) reçoit l'emplacement du
compte qu'il restaure ; le chemin d'adoption d'orphelin (`:1755`) ne peut pas
le connaître — il lui faut une route **`GET /api/auth/session/slots`** qui
rend la liste des emplacements portant une session (`[0, 2]`), sans aucun
secret. Le client demande alors le bon.

**L'état persisté (D4, E3).** `activeAccountId` est aujourd'hui écrit dans
**deux** clés — `auth-storage` et `account-registry` — par des onglets qui ne
se voient pas. Il n'en garde qu'une (`account-registry`, qui porte déjà les
comptes). Et `partialize` cesse de renvoyer `{}` : un état transitoire non
authentifié n'efface plus la mémoire des autres onglets ; seule une
déconnexion explicite efface, et elle vise la bonne clé.

## 5. Les lots

### Lot 1 — la reproduction, et le filet

**T1.1 — Épreuves unitaires en échec d'abord.** `stores/__tests__/` porte
déjà `auth-store-logout.test.ts` et `account-store-rehydrate.test.ts` :
étendre plutôt que créer. Trois épreuves qui doivent échouer avant les
correctifs : (a) une déconnexion efface bien la clé `account-registry` ;
(b) un état transitoire non authentifié n'efface pas `auth-storage` ;
(c) la restauration demande l'emplacement du compte, pas `0`. Lancer par
`npm test` (porte posée le 18 sept., `scripts/bascule.sh` la passe).

**T1.2 — L'épreuve d'attaque du poste partagé.** Dans `integration/tests`
(Playwright + Stalwart conteneurisé, `npm run test:integration`) : deux
contextes, deux comptes ; A se déconnecte ; B revient en arrière ; B doit
voir l'écran de connexion et **aucune requête JMAP ne doit partir** au nom
de A. **Réserve à lever** : le cache de navigation ne se force pas de façon
fiable depuis Playwright ; si l'épreuve ne peut pas l'obtenir, elle vérifie
le **mécanisme** (client démonté, revalidation appelée, rendu retenu) et la
recette humaine porte le reste (T6.2). À constater, et à inscrire au journal.

**T1.3 — Le relevé de départ.** Consigner au journal l'état mesuré avant
correction : les deux `401 /api/auth/session` du 18 sept. à 12:38, le corps de
22 octets (`{"error":"No session"}`, vérifié au caractère près), et le trafic
JMAP par compte et par navigateur qui a servi de preuve.

### Lot 2 — les deux correctifs acquis

**T2.1 — La clé fantôme.** `stores/auth-store.ts:667` :
`removeItem('account-storage')` → `removeItem('account-registry')`. Vérifier
qu'aucun autre endroit n'écrit `account-storage` (il n'existe pas). Épreuve :
T1.1(a) passe au vert.

**T2.2 — Les emplacements.** Route `GET /api/auth/session/slots` (modèle :
`app/api/auth/session/route.ts`, mêmes gardes `Sec-Fetch-*` que le `PUT`),
qui parcourt `0..MAX_ACCOUNT_SLOTS` (`lib/account-utils.ts`, = 50) et rend les
emplacements dont `sessionCookieName(slot)` (`lib/auth/session-cookie.ts`)
porte une valeur. **Aucun secret dans la réponse** : des numéros, rien
d'autre. Puis corriger `:2084` (emplacement du compte restauré) et `:1755`
(interroger la route). Épreuve : T1.1(c).

### Lot 3 — la propagation de la déconnexion (E1)

**T3.1 — Le canal.** `lib/auth/session-channel.ts` : ouverture paresseuse,
identifiant d'onglet (`crypto.randomUUID()`), émission et réception typées,
repli `storage`. Aucune dépendance aux stores — il transporte, il ne décide
pas.

**T3.2 — L'émission.** `logout()` et `logoutAll()`
(`stores/auth-store.ts:1450`, `:1509`) diffusent **après** avoir effacé leur
propre état et **avant** `redirectToLogin()`, pour qu'un onglet lent ne
ressuscite rien. `removeAccount` diffuse `scope: 'account'`.

**T3.3 — La réception.** Un écouteur monté une fois (modèle :
`components/providers/`), qui démonte les clients, évince l'état et redirige.
Un onglet déjà sur l'écran de connexion ne fait rien.

**T3.4 — Épreuve.** Deux onglets, deux comptes : déconnexion de l'un,
l'autre part à la connexion en moins d'une seconde, et ses requêtes JMAP
cessent.

### Lot 4 — la revalidation au retour de cache (E2a)

**T4.1 — Le garde de page.** Écouteur `pageshow` / `persisted` +
`visibilitychange`, monté au même endroit que T3.3. Le rendu est **retenu**
tant que la vérification court.

**T4.2 — La vérification.** `PUT /api/auth/session?slot=<emplacement>` ;
réponse ≠ 200 → démontage et connexion. Réutilise la résolution
d'emplacement de T2.2 — deux mécanismes, une seule source de vérité.

**T4.3 — Épreuve d'attaque.** T1.2 passe au vert, ou sa réserve est levée et
consignée.

### Lot 5 — l'état persisté cohérent (E3)

**T5.1 — Un seul détenteur du compte actif.** Retirer `activeAccountId` du
`partialize` d'`auth-storage` (`:2211`) ; `account-registry` le porte seul.
Vérifier les lecteurs : `lib/auth/active-account-slot.ts` lit déjà les deux
avec une préférence — il n'en lira plus qu'une.

**T5.2 — Ne plus vider sur un état transitoire.** `partialize` ne renvoie
plus `{}` quand `isAuthenticated` est faux ; il persiste un état minimal
cohérent. Seule la déconnexion explicite efface (T2.1). Épreuve : T1.1(b).

**T5.3 — L'invite de notifications.** Vérifier qu'elle ne réapparaît plus :
son refus est écrit sous un `accountId` déterministe, le défaut venait du
compte actif qui basculait. Aucune ligne à changer si T5.1 suffit — le
constater plutôt que le supposer.

### Lot 6 — la politique de session (E2b, D5, D6)

**T6.1 — L'expiration d'inactivité, côté serveur.** Le cookie chiffré porte
aujourd'hui `{ serverUrl, username, password }` et vit trente jours
(`SESSION_COOKIE_MAX_AGE`). Y ajouter un **horodatage de dernière activité**,
réécrit à chaque passage par une route authentifiée (le pass-through JMAP,
`PUT /api/auth/session`), et refuser en `401` au-delà du délai d'inactivité —
**trente minutes, acté par Sadik le 18 sept.** Le `maxAge` du cookie devient
la **borne haute**, pas la politique.
**Piège à éviter** : réécrire le cookie à chaque requête coûte un
déchiffrement/chiffrement par appel — n'écrire que si l'horodatage a plus
d'une minute, et le lire sans réécrire sinon.

**T6.2 — Le choix de la machine, à la connexion.** `rememberMe` existe déjà
dans le formulaire et dans `stores/auth-store.ts`, mais **n'a aucun effet sur
le cookie** (D5). Le brancher : coché → cookie persistant (borne haute
inchangée) ; **décoché → cookie de session**, qui meurt avec le navigateur.
**La valeur par défaut devient « poste partagé » (décoché)** — l'inverse
d'aujourd'hui, et le bon défaut pour une salle. Le libellé doit dire ce qu'il
fait : « rester connecté sur cette machine » plutôt qu'un « se souvenir de
moi » qui ne se souvient de rien.

**T6.3 — Assainir `markSessionExpired` (D6).** La fonction et sa présentation
sont bonnes — toast, `redirect_after_login`, retour à la connexion : **rien à
réécrire, tout à réorienter.** Elle doit être appelée **quand une session a
réellement expiré** (le `401` de T6.1), et **cesser** de l'être en fin de
chemin de restauration (`:1995`, `:2153`), où elle annonce aujourd'hui nos
propres défauts. Un échec de restauration se dit autrement : un état d'erreur,
pas un mensonge sur la cause. Épreuve : après les lots 2 à 5, aucun toast
« session expirée » ne doit apparaître **sauf** après le délai d'inactivité.

### Lot 7 — recette, bascule, reversement

**T7.1 — Portes.** `npm run typecheck && npm run lint && npm test` (298
fichiers), puis `npm run test:integration`.

**T7.2 — Recette humaine, exigence par exigence.** Deux navigateurs, deux
comptes, plusieurs onglets : **E1** (déconnexion propagée), **E2a** (retour
arrière après déconnexion → écran de connexion), **E2b** (attendre le délai,
obtenir le toast d'expiration, et lui seul), **E3** (actualiser et naviguer
sans sursaut). Plus la vérification du défaut « poste partagé » : fermer le
navigateur sans cocher, rouvrir, ne plus être connecté. Vérification sur
téléphone (condition de livraison, AGENTS).

**T7.3 — Bascule et publication.** `scripts/bascule.sh` en tmux sous
`deploy` ; commit de clôture et push sur la forge (FOUNDATIONS, déc. 5).

**T7.4 — Vérifier la séparabilité.** Les commits des lots 2 à 6 ne doivent
toucher aucun fichier du SIS — le constater plutôt que l'espérer :
`git diff --stat` du chantier entier, et aucun chemin `*/sis/*`. Rien ne part
en amont (§ 6) ; c'est la prochaine montée de version de Bulwark que cette
propriété sert.

**T7.5 — Section d'état du plan.** Ce qui était prévu et ce qui a eu lieu,
côte à côte (prd/README) — sans réécriture.

## 6. Le rapport à l'amont — tranché : rien ne sort

**Décision de Sadik, 18 sept. : ni *pull request*, ni signalement de faille,
pour l'instant. Ces correctifs vivent dans notre fork.** Sa raison, telle
qu'il la pose : les développeurs d'origine ont peut-être les leurs, nous
avons les nôtres.

Ce que cela change, et ce que cela ne change pas :

- **Les correctifs restent séparables du SIS.** La consigne demeure — aucun
  lot de ce chantier n'entre dans `lib/sis/`, `components/sis/` ni
  `app/api/sis/` — mais elle change de raison. Ce n'était pas une condition
  de contribution ; c'est de l'hygiène de fork : chaque montée de version de
  Bulwark devra rejouer nos correctifs sur un code amont qui aura bougé, et
  des commits qui ne touchent qu'aux fichiers d'authentification se rejouent,
  quand des commits mêlés se perdent.
- **La porte reste ouverte.** Rien n'est détruit par cette décision : les
  commits restent présentables tels quels le jour où l'on changerait d'avis.
  À rouvrir si le contexte change — ce n'est pas une question à reposer au
  chantier, mais une possibilité à ne pas refermer par construction.
- **Notre fork est AGPL et publié** sur `texbouja/azcpge` : les correctifs y
  sont visibles de qui les cherche, ce qui n'est ni un signalement ni une
  publication, seulement l'état du droit.

## 7. Ce qui reste à trancher

- **Le marteau du cache de navigation** : si T4.3 montre que la revalidation
  ne retient pas le rendu de façon fiable sur un navigateur donné,
  faut-il désactiver le cache sur les documents authentifiés
  (`Cache-Control: no-store`), au prix du bouton Précédent ? Par défaut
  **non** ; à rouvrir avec la mesure en main.
- ~~Le délai d'inactivité~~ — **tranché le 18 sept. : trente minutes**, avec
  la limite que Sadik y attache (§ 2) : la mesure rattrape l'oubli, elle ne
  remplace pas l'habitude de se déconnecter en quittant un poste.

## 8. La descendance

Rien de ce chantier n'entre dans le SIS, et rien n'en dépend : `0.02`
reprend à son lot 4 dès la clôture. La question de l'expiration d'inactivité
(§ 7) rejoint la mise en service (`1.xx`).

## 9. État — au 18 sept. 2026

Les lots 1 à 6 sont exécutés ; le 7 l'est à l'exception de ce qui demande un
navigateur et une bascule. Ce qui était prévu et ce qui a eu lieu, côte à côte
(prd/README) :

| Lot | Prévu | Ce qui a eu lieu |
| --- | --- | --- |
| 1 | trois épreuves en échec | deux écrites ; la première **passe** et requalifie D4 (journal) ; l'épreuve d'attaque Playwright non écrite, réserve du plan tenue |
| 2 | clé fantôme + emplacements | fait ; route `GET /api/auth/session/slots` posée, les deux chemins l'interrogent |
| 3 | canal entre onglets | fait, avec repli `storage` et trois émissions |
| 4 | revalidation au retour de cache | fait, avec trois épreuves unitaires |
| 5 | état persisté cohérent | fait ; `activeAccountId` ne vit plus que dans le registre |
| 6 | politique de session | fait, **plus large que prévu** : le cookie ne s'écrivait pas du tout sans « se souvenir de moi » (journal) |
| 7 | recette, bascule | portes vertes ; **la bascule et la recette humaine restent** |

**Portes** : `typecheck` vert, `lint` 0 erreur (7 avertissements amont),
**301 fichiers et 3 858 épreuves au vert**. Séparabilité vérifiée (T7.4) :
quinze fichiers touchés, **aucun chemin `*/sis/*`**.

**Ce qui reste, et qui ne peut pas se faire sans navigateur ni sans main sur
la production :**

- la **bascule** (`scripts/bascule.sh`, tmux sous `deploy`) — elle passera les
  tests d'elle-même, porte posée le 18 sept. ;
- la **recette humaine** T7.2, exigence par exigence, y compris sur téléphone ;
- le **libellé de la case** « rester connecté sur cette machine », qui doit
  dire ce qu'elle fait maintenant qu'elle le fait.
