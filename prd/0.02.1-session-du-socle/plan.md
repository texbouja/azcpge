# 0.02.1 — la session du socle : plan

Bulwark tient le courrier, les contacts et l'agenda d'une personne : peu
d'applications sont plus intimes. Son cycle de session, hérité tel quel de
l'amont v1.9.2, suppose une machine personnelle et un seul compte. Le centre
est l'inverse : **des postes partagés, et plusieurs comptes par personne.**
Ce chantier rend la session du socle sûre dans cet usage-là.

Il s'insère entre `0.02` (en cours) et `0.03` : le troisième segment est
prévu pour ça (`prd/README.md`), et la chronologie prime sur le sujet.

## 1. Le constat — quatre défauts, tous amont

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

## 2. Les exigences — ce que le chantier doit livrer

Posées par Sadik le 18 sept., et elles commandent le reste :

- **E1 — une seule connexion active, quels que soient les onglets.** Se
  déconnecter d'un onglet déconnecte tous les autres. C'est le comportement
  ordinaire d'une application à session, et Bulwark ne l'a pas parce que sa
  session n'est pas dans le cookie.
- **E2 — aucune session ne survit sans écran connecté.** Ni par le cache de
  navigation, ni par un onglet oublié. C'est l'exigence de sécurité, et elle
  décide de la priorité du chantier.
- **E3 — plus de sursaut vers l'écran de connexion.** Ni à l'actualisation,
  ni à l'ouverture d'un écran.

**E1 et E2 tranchent une question restée ouverte** : le compte actif
doit-il être propre à chaque onglet (`sessionStorage`) ou partagé ? Propre à
l'onglet rendrait la propagation *plus* difficile. **Il reste partagé, et
devient coordonné.**

## 3. Ce qu'on fait, ce qu'on ne fait pas

**On fait** — quatre mécanismes, dans cet ordre de sûreté :

1. les deux correctifs acquis (D3, D4), isolés et sans risque ;
2. un **canal de session entre onglets** (E1) ;
3. une **revalidation au retour de cache** (E2) ;
4. un **état persisté cohérent** — un seul détenteur du compte actif (E3).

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

**La revalidation (E2).** `window.addEventListener('pageshow', e => …)` :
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

### Lot 4 — la revalidation au retour de cache (E2)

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

### Lot 6 — recette, bascule, reversement

**T6.1 — Portes.** `npm run typecheck && npm run lint && npm test` (298
fichiers), puis `npm run test:integration`.

**T6.2 — Recette humaine, sur les trois exigences.** Deux navigateurs, deux
comptes, plusieurs onglets : E1 (déconnexion propagée), E2 (retour arrière
après déconnexion → écran de connexion), E3 (actualiser et naviguer sans
sursaut). Vérification sur téléphone (condition de livraison, AGENTS).

**T6.3 — Bascule et publication.** `scripts/bascule.sh` en tmux sous
`deploy` ; commit de clôture et push sur la forge (FOUNDATIONS, déc. 5).

**T6.4 — Reversement amont.** Les commits des lots 2 à 5 ne touchent aucun
fichier du SIS : ils se rejouent tels quels sur `bulwarkmail/webmail`. Voir
§ 6 pour la forme du signalement.

**T6.5 — Section d'état du plan.** Ce qui était prévu et ce qui a eu lieu,
côte à côte (prd/README) — sans réécriture.

## 6. Le reversement amont, et la divulgation

Ces défauts sont ceux de Bulwark, notre fork est AGPL et l'amont est déclaré
dans `FOUNDATIONS.md`. Les correctifs ont vocation à y remonter — c'est aussi
la meilleure façon de ne pas les reporter à chaque montée de version.

**Mais D2 est une faille, pas un bogue de confort.** Publier une
*pull request* qui décrit le scénario d'attaque, c'est le publier pour toutes
les instances Bulwark non corrigées, y compris celles des écoles. La voie
d'abord : **un avis de sécurité privé** à l'org `bulwarkmail` (les dépôts
GitHub offrent le signalement privé), puis la *pull request* publique quand
un correctif amont existe ou que le délai convenu est passé. Les lots 2, 3 et
5 (confort et cohérence) peuvent partir en *pull request* ouverte sans
attendre — ils ne décrivent aucune attaque.

**À trancher par Sadik** (§ 7) : qui signale, et sous quel nom.

## 7. Ce qui reste à trancher

- **La divulgation** : avis privé d'abord, oui — mais sous quelle identité, et
  avec quel délai avant publication ? Décision de Sadik.
- **Le marteau du cache de navigation** : si T4.3 montre que la revalidation
  ne retient pas le rendu de façon fiable sur un navigateur donné,
  faut-il désactiver le cache sur les documents authentifiés
  (`Cache-Control: no-store`), au prix du bouton Précédent ? Par défaut
  **non** ; à rouvrir avec la mesure en main.
- **La durée de vie d'un onglet oublié** : E2 traite le retour de cache et la
  déconnexion explicite. Un onglet resté ouvert toute la nuit sur un poste
  partagé reste une session vivante. Faut-il une expiration d'inactivité, et
  de quelle durée ? Question ouverte, hors du présent périmètre — elle
  appartient à la mise en service.

## 8. La descendance

Rien de ce chantier n'entre dans le SIS, et rien n'en dépend : `0.02`
reprend à son lot 4 dès la clôture. La question de l'expiration d'inactivité
(§ 7) rejoint la mise en service (`1.xx`).
