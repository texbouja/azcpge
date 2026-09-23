# Étude — qui authentifie le centre

*23 sept. 2026. Étude demandée par Sadik, en amont de toute décision. Elle ne
propose pas d'implémentation : elle établit ce qui est vrai, ce qui reste à
vérifier, et ce qu'il faut trancher.*

> **Pourquoi cette étude existe.** La précédente tentative avec Authentik a
> déçu — non parce qu'Authentik était mauvais, mais parce que je ne l'avais
> pas étudié : on a découvert ses notions et ses limites **après**
> l'intégration, au coup par coup. L'ordre est donc inversé ici : la
> documentation d'abord, la décision ensuite, le code en dernier.

## 1. Le problème réel, et non celui qu'on croit

La crainte énoncée : *« si Stalwart tombe ou refuse des connexions, plus
personne ne peut se connecter »*.

Ce n'est pas une crainte théorique — **c'est arrivé, trois fois en huit
jours**, et le chantier 0.05 l'a documenté. La cause n'était même pas une
panne : Stalwart **bannissait** une adresse. Comme il ne voyait pas l'adresse
du visiteur mais celle du relais nginx, il bannissait *la porte*, et tout le
monde tombait avec elle — webmail, SIS, administration.

**La distinction compte pour la suite** : un serveur de courrier porte une
défense anti-abus, parce qu'il est exposé au monde entier sur des ports
publics. Un serveur d'identité n'a pas cette raison d'être agressif. Ce n'est
donc pas « Stalwart est fragile » — c'est **« un service qui doit se défendre
contre l'Internet entier n'est pas le bon endroit pour garder les clés de la
maison »**.

## 2. La première chose à dire, parce qu'elle contredit l'intuition

**Déplacer l'authentification vers Authentik ne supprime pas le point unique
de défaillance : il le déplace.** Dans l'architecture visée, Stalwart valide
les jetons *auprès d'Authentik*. Si Authentik tombe, plus personne ne se
connecte — ni au courrier, ni au SIS.

Le gain n'est donc pas la redondance. Il est ailleurs, et il est réel :

| | aujourd'hui | avec un IdP |
| --- | --- | --- |
| ce qui peut fermer la porte | une défense anti-abus déclenchée par des sondes venues d'Internet | une panne du service d'identité |
| fréquence constatée | **trois fois en huit jours** (0.05) | à établir |
| le SIS survit-il à une panne du courrier ? | non | **oui, si l'IdP tient** |

**Ce qu'il faut refuser d'entendre** : « on gagne en disponibilité ». Ce qu'on
gagne, c'est de **séparer deux métiers** — distribuer du courrier, et dire qui
est qui — pour que l'incident de l'un ne ferme plus l'autre.

## 3. Ce que le gist prouve, et ce qu'il ne couvre pas

Le lien donné rendait 404 : l'identifiant portait un `n` de trop. Le vrai est
[gist.github.com/shor0814/3569f42ff4fee1becf67d24e14990356](https://gist.github.com/shor0814/3569f42ff4fee1becf67d24e14990356).

**Il porte exactement notre pile** — Authentik + Stalwart + **Bulwark
webmail** + Thunderbird — ce qui est une chance rare. Ce qu'il établit :

- trois **providers** distincts dans Authentik (stalwart-mail, bulwark-webmail,
  thunderbird), tous adossés au même `userinfo` ;
- Stalwart en directory `oidc`, validant par **userinfo et non par
  introspection** — parce que l'introspection d'Authentik ne rend les claims
  complets que pour les jetons émis par *le même* provider, ce qui
  décapiterait l'email côté Stalwart ;
- Bulwark piloté par `OAUTH_ENABLED`, `OAUTH_CLIENT_ID`, `OAUTH_ISSUER_URL`
  — **notre fork porte déjà ce chemin**, avec ses tests
  (`lib/__tests__/oauth-token-exchange.test.ts`) ; il est simplement éteint.

**Trois pièges qu'il signale, et qui nous concernent directement :**

1. **La boîte n'existe qu'après la première connexion.** Stalwart ne crée le
   compte interne qu'à la première authentification OIDC : un courrier
   adressé à quelqu'un qui ne s'est jamais connecté **rebondit**. Pour un
   centre qui inscrit 194 élèves en août et leur écrit avant la rentrée,
   c'est un défaut de premier ordre. Contournement : pré-créer les boîtes par
   l'API.
2. **`OAUTH_ISSUER_URL` sans barre oblique finale**, sans quoi la découverte
   fabrique un double slash qu'Authentik refuse.
3. **Un contournement CORS** est nécessaire sur `.well-known` — le gist passe
   par une règle Cloudflare ; nous sommes derrière nginx, donc **à retraduire**
   et non à recopier.

**Ce qu'il ne couvre pas, et qui est précisément ce qui nous a coûté la
dernière fois :** il ne dit pas un mot des licences d'Authentik, de ses
rôles, ni de ses groupes. Il s'en sert comme d'un fournisseur OIDC générique.

## 4. Authentik : ce qui est payant, et le malentendu sur « les rôles »

**Le malentendu d'abord, parce qu'il explique la déception passée.** Ce
qu'Authentik appelle **RBAC** n'est pas ce dont nous avons besoin : c'est le
droit d'administrer **Authentik lui-même** — qui peut créer un provider, gérer
tel objet dans son interface. C'est cette délégation d'administration qui est
poussée vers l'Enterprise.

**Ce dont nous avons besoin porte un autre nom** : des **groupes** et des
**property mappings**, qui font voyager l'appartenance dans le jeton sous
forme de claim. C'est du OIDC standard, et c'est dans l'édition libre.

La page de tarification de l'éditeur confirme, pour l'édition libre : OIDC,
SAML, LDAP, SCIM, RADIUS, Kerberos, proxy ; attributs personnalisés sur les
utilisateurs et les groupes ; **aucune limite de nombre d'utilisateurs,
aucun prix par tête**. L'Enterprise ajoute la gestion des accès privilégiés,
les intégrations Google/Entra, le mTLS, l'audit de conformité, et le support
— $5 par utilisateur interne et par mois.

> **À vérifier avant de s'engager, et non à déduire de cette page** : que
> l'émission d'un claim de groupe dans le jeton fonctionne bien en édition
> libre *sur la version qu'on posera*. C'est exactement le genre de détail
> qui s'est retourné contre nous la dernière fois. La vérification est
> cheap : un Authentik jetable, un provider, un jeton lu à la main.

**Le coût d'exploitation, lui, est certain** : Authentik demande **PostgreSQL
et Redis** en plus de lui-même. Trois conteneurs de plus sur le VPS pour dire
qui est qui.

## 5. Le couplage réel — et il est plus profond qu'un mot de passe

C'est le point que l'étude a fait apparaître et qu'aucune documentation
extérieure ne pouvait donner.

**Nos rôles ne sont pas stockés : ils sont déduits des permissions Stalwart**
(`lib/sis/roles.ts`), en trois paliers :

1. le compte porte `sysAccountGet` → on lit ses rôles dans l'annuaire Stalwart ;
2. il porte `sysRoleGet` sans le premier → rôle de palier base, et le nom fin
   (`tutor` ou `eleve`) vient **du métier**, par ses affectations en base SIS ;
3. ni l'un ni l'autre → aucun rôle maison, refus par défaut.

Autrement dit, **savoir qu'une personne est professeur passe aujourd'hui par
les permissions d'un serveur de courrier**. C'est ingénieux et c'est fragile :
la note en tête du module dit elle-même que la voie a été trouvée faute de
mieux, l'objet `Role` de Stalwart n'ayant pas de champ de membres.

**Conséquence pour la décision** : le vrai gain d'un IdP n'est pas la
disponibilité, c'est de rendre les rôles **explicites**. Et Stalwart sait déjà
les recevoir : son backend OIDC expose `claimGroups`, fait pour lire
« groups » ou « roles » dans le jeton.

> **Réserve de méthode.** La documentation OIDC que j'ai lue est celle du site
> courant ; elle décrit `issuerUrl`, `claimGroups`, `requireAudience`. Le gist,
> lui, montre `endpoint.method = "userinfo"`. **Les deux formes diffèrent** :
> la nôtre est la **v0.16.19**, et rien ne doit être écrit sans avoir vérifié
> la forme exacte qu'elle accepte. C'est la règle du dépôt — la doc d'une
> autre version induit en erreur.

## 6. Les alternatives, honnêtement

| | ce que c'est | pour nous |
| --- | --- | --- |
| **Authentik** | IdP complet, OIDC/SAML/LDAP/SCIM | le chemin documenté pour notre pile exacte ; coûte Postgres + Redis |
| **Keycloak** | l'IdP de référence, Red Hat, depuis 2014 | le plus éprouvé, mais **au-dessus d'1 Go de RAM au repos** — lourd pour un VPS qui porte déjà tout le reste |
| **Zitadel** | moderne, bon OIDC | LDAP immature ; nous n'en avons pas besoin, mais l'écosystème est plus mince |
| **Kanidm** | la génération suivante : OIDC, LDAP, RADIUS, léger | jeune, moins complet ; **à regarder sérieusement** si la sobriété prime |
| **Authelia** | < 30 Mo de mémoire | **ne convient pas** : c'est un portier devant un reverse proxy, pas un fournisseur d'identité que Stalwart pourrait interroger |
| **Pocket ID** | OIDC minimal, volontairement simple | à évaluer si l'on veut le strict nécessaire |
| **Ne rien changer** | Stalwart reste l'autorité | 0.05 a montré le coût ; mais le second IP en retire la cause principale |

**La dernière ligne n'est pas une plaisanterie.** Le second IP que tu viens
d'acquérir traite la cause réelle des trois pannes : Stalwart verra enfin les
adresses des visiteurs et bannira le bon coupable. Changer d'autorité
d'identité *et* poser le second IP dans le même mouvement, ce serait traiter
deux fois le même symptôme sans savoir lequel a opéré.

## 7. Ce qui reste à vérifier avant de décider

Aucun de ces points ne se déduit — tous se constatent, et tous sont peu
coûteux :

1. **La forme de configuration OIDC acceptée par Stalwart v0.16.19** (et non
   par la version courante du site).
2. **Qu'un claim de groupe voyage** depuis Authentik en édition libre, et que
   Stalwart le lise dans `claimGroups`.
3. **Que le chemin OAuth de notre fork fonctionne** contre un IdP réel — il
   est présent et testé, mais n'a jamais servi ici.
4. **Le rebond des boîtes non encore connectées** : mesurer ce que ça coûte
   pour 194 élèves inscrits avant la rentrée.
5. **Le contournement CORS sur `.well-known`**, à écrire pour nginx et non
   recopié de Cloudflare.
6. **La charge réelle** d'Authentik + Postgres + Redis sur le VPS.

## 8. Ce que je recommande, et ce qui t'appartient

**Séparer les deux décisions**, parce qu'elles ne répondent pas au même
problème :

- **poser le second IP** traite les pannes de 0.05, et se fait sans rien
  changer d'autre. C'est du gain immédiat et réversible ;
- **déplacer l'autorité d'identité** traite un problème de structure — des
  rôles déduits de permissions de courrier — et mérite son propre chantier,
  après les six vérifications ci-dessus.

Ce qui t'appartient, et que je ne tranche pas :

- la sobriété contre la complétude — Authentik (documenté pour notre pile,
  trois conteneurs) contre Kanidm ou Pocket ID (plus légers, moins de
  chemins tout tracés) ;
- **ce qu'on fait des clients qui ne savent pas parler OAUTHBEARER** —
  Outlook, Apple Mail, et Thunderbird sans greffon. Le gist maintient des
  mots de passe d'application en repli. Si le centre en dépend, l'identité
  unique n'est pas entière, et il faut le savoir avant, pas après.

## Sources

- [Le gist de shor0814 — Stalwart + Authentik + Bulwark + Thunderbird](https://gist.github.com/shor0814/3569f42ff4fee1becf67d24e14990356)
- [Stalwart — OpenID Connect comme backend d'authentification](https://stalw.art/docs/auth/backend/oidc/)
- [Stalwart — annonce d'OpenID Connect](https://stalw.art/blog/openid-connect/)
- [authentik — tarification, libre contre Enterprise](https://goauthentik.io/pricing/)
- [authentik — contrôle d'accès (RBAC)](https://docs.goauthentik.io/docs/users-sources/access-control/)
- [Discussion Stalwart #3095 — connexion OIDC avec authentik et bulwarkmail](https://github.com/stalwartlabs/stalwart/discussions/3095)
- [Comparatif Authentik / Authelia / Keycloak / ZITADEL](https://prohomelab.com/en/posts/sso-comparison/)
