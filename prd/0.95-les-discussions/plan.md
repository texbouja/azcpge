# 0.95 — Les discussions (Matrix)

Sadik, 28 oct. 2026 : le centre a sa messagerie instantanée, **Matrix**
— Synapse pour serveur, Element pour client —, ouverte par **l'OIDC du
socle**. **Les groupes Stalwart y sont reconduits** : chaque groupe a son
salon, et qui est du groupe est du salon.

## 1. Les arbitrages (Sadik, 28 oct.)

| question | choix |
| --- | --- |
| le nom du serveur — **irréversible**, il entre dans chaque identifiant | **`mpstar.ma`** : `@prenom.nom:mpstar.ma`, comme l'adresse du courrier |
| où vit Element | **un module du socle**, *Discussions*, à côté de *Messagerie* et *Fichiers* |
| les groupes reconduits | **promotions** (`mpsi1-2026`), **niveaux** (`mpsi2026`), **professeurs** (`profs`) et **matière-niveau** (`maths-mpsi`), **direction** |
| le mobile | **le web seul** d'abord, téléphone compris ; les applications (Element X) font un chantier à part — sur iPhone, leurs notifications passent par la passerelle d'Element, un tiers |
| le chiffrement (29 oct.) | **aucun**, conversations à deux comprises : ni clés, ni vérification d'appareil (§ 5.1) |
| le téléphone (29 oct.) | **le web au téléphone est une voie à part entière** ; une application mobile reste possible, jamais la seule voie (§ 7, *Au téléphone*) |

## 2. Ce qui se pose

| brique | rôle | où |
| --- | --- | --- |
| **Synapse** | le serveur Matrix | conteneur `synapse`, servi par `matrix.mpstar.ma` (l'API client seule) |
| **MAS** (Matrix Authentication Service) | l'authentification de Synapse ; **client OIDC du socle**, sans mot de passe à lui | conteneur `mas`, sous `matrix.mpstar.ma/auth/` (`prefix: /auth`) |
| **sa base** | PostgreSQL de Synapse et de MAS | conteneur `matrix-db`, à part de `sis-db` |
| **Element Web** | le client | **construit ici** (§ 7), conteneur `element`, montré par le module *Discussions* |
| `mpstar.ma/.well-known/matrix/client` | désigne `matrix.mpstar.ma` | la page d'accueil nginx (pose `root`) |

**Un seul hôte**, `matrix.mpstar.ma` (`nginx/2-matrix.mpstar.ma`) :
Element à la racine (3130), MAS sous `/auth/` (3131) et pour la
connexion de compatibilité (3132), Synapse pour `/_matrix` et
`/_synapse/client` (3133). La fédération et l'administration n'y passent
pas (404) ; Element ne s'encadre que dans `az.mpstar.ma`.

Les versions se fixent au lot 1, d'après leur documentation, et
s'épinglent par empreinte. Repères au 28 oct. : Synapse v1.164, MAS
v1.28, Element Web v1.12.33.

## 3. L'identité

**Le socle atteste, MAS le croit.** MAS a le socle pour seul fournisseur
amont et **aucun mot de passe** (`passwords.enabled: false`) : il part
droit vers le socle. L'identifiant Matrix est **la partie locale de
l'adresse du centre**, imposée (`require`), jamais suggérée ; un conflit
échoue (`on_conflict: fail`), sans liaison par le nom.

**Les comptes naissent de l'inscription** (FOUNDATIONS) : le socle crée
le compte Matrix quand il crée la boîte, par l'API d'administration de
MAS. **Un départ ferme la connexion** : le compte Matrix se verrouille,
ses messages restent.

**Aucun compte de service** : le socle agit au nom de `sisadmin@`, à qui
il délivre un jeton d'administration, comme pour Stalwart.

## 4. Les groupes, en salons

Le socle **tire les salons des groupes**, comme il les tire des données
du SIS (`lib/lms/groupes.ts`) : un salon par groupe, nommé comme lui,
**créé et tenu au nom de `sisadmin@`**. Les membres suivent le groupe :
à chaque changement d'affectation ou d'inscription, et chaque nuit. On
n'entre dans ces salons ni n'en sort à la main.

Les salons de l'année se rangent dans un **espace** du centre. Les
promotions s'accumulent comme les groupes : un élève de MP garde le salon
de sa MPSI.

Les autres salons — à deux, à plusieurs — s'ouvrent librement entre
comptes du centre.

## 5. Fermé au dehors, sans mouchard

- **Pas de fédération** : aucun écouteur fédéral, `federation_domain_whitelist: []`,
  aucun serveur de clés de confiance ; personne du dehors ne rejoint ni ne lit.
- **Rien n'appelle un tiers** : ni statistiques (`report_stats: false`),
  ni serveur d'identité, ni aperçu de liens, ni gestionnaire
  d'intégrations, ni carte, ni rapport de bogue, ni Jitsi. Chaque image
  est fouillée avant d'être posée, et Element éprouvé sous un bloqueur.
- **Les profils** ne se lisent qu'entre comptes qui partagent un salon.

### 5.1 Sans chiffrement (Sadik, 29 oct.)

Une parole d'école se lit sur tout appareil, sans clé à garder : pas de
chiffrement de bout en bout. Trois étages, parce qu'un client tiers
n'obéit qu'au serveur :

| où | quoi |
| --- | --- |
| `mpstar.ma/.well-known/matrix/client` | `io.element.e2ee.force_disable` : Element ne propose plus le chiffrement, et un compte sans clés n'en crée pas — ni la page « Confirmez votre identité numérique » |
| Synapse, module `azcpge_sans_chiffrement` | à la création d'un salon, l'état `m.room.encryption` est retiré (le salon naît en clair) ; l'activer ensuite est refusé (403) |
| nginx, `matrix.mpstar.ma` | `/keys/device_signing/upload` refusé : aucun client ne pose d'identité chiffrée, qui ramènerait la vérification sur le web |

Element garde son bandeau « Vérifiez cet appareil », que `force_disable`
ne retire pas (`DeviceListener`) : le module du centre l'écarte
(`window.mxToastStore`). Les libellés « non chiffré » de la saisie sont
remplacés (`custom_translations_url`), le cadenas barré masqué.

Les trois comptes qui avaient déjà des clés les perdent, Synapse à
l'arrêt, une fois le `.well-known` posé — sans quoi Element les recréerait
à la connexion suivante ; aucun salon n'était chiffré, aucun message n'est
perdu.

## 6. Les mathématiques

**Element compose le LaTeX par KaTeX** (vérifié dans la documentation et
le code d'Element Web v1.12.33, KaTeX `^0.18`). C'est une fonction
*labs*, `feature_latex_maths`, que la configuration **force pour tous** :

```json
{ "features": { "feature_latex_maths": true } }
```

- **Les délimiteurs** : `$…$` et `\(…\)` en ligne ; `$$…$$` et `\[…\]`
  en display, **seuls sur leur ligne**. `latex_maths_delims` les
  changerait ; on garde ceux-là, ceux du Mur et des articles.
- **Ce qui part** : le message porte sa formule en clair
  (`data-mx-maths`) et une version de secours en code ; Element la compose
  à la lecture. Un client qui ne compose pas (Element X aujourd'hui)
  montre le LaTeX brut, lisible.
- **Les limites** : pas de macros propres au centre (KaTeX y est appelé
  sans `macros`) ; une formule fausse s'affiche en rouge, sans bloquer le
  message (`throwOnError: false`) ; le compositeur riche (WYSIWYG) n'en
  tient pas compte — le compositeur Markdown, celui par défaut, reste.
- **À éprouver** au lot 4 : les polices de KaTeX servies avec Element,
  aucune chargée au dehors ; une formule en ligne et une en display, au
  téléphone ; l'aperçu de la notification, qui montre le LaTeX brut.

## 7. Les thèmes

**Element doit avoir l'air du socle** (Sadik, 29 oct. : « tout doit être
fait pour le meilleur support possible de notre style »), clair comme
sombre, et suivre le thème que la personne a choisi dans le socle — pas
celui d'Element, ni seulement celui du système.

**Ce qu'Element offre** (doc et code d'Element Web v1.12.33) : des thèmes
propres, dans `config.json` (`setting_defaults.custom_themes`), chacun
clair ou sombre (`is_dark`), avec :

- `colors` — l'ancien jeu : accent, primaire, avertissement, barre
  latérale, liste des salons (`roomlist-*`), fil (`timeline-*`), huit
  couleurs de noms et huit d'avatars ;
- `compound` — **tout jeton `--cpd-*`** du système de design actuel,
  celui que lit la nouvelle interface : couleurs, mais aussi polices,
  rayons, espacements ;
- `fonts` — `@font-face`, police générale, police à chasse fixe.

**Ce qu'il n'offre pas** : du CSS libre ; le suivi du système avec des
thèmes propres (il ne bascule qu'entre ses `light` et `dark` intégrés) ;
un moyen, pour la page qui l'encadre, de lui dicter un thème.

**Ce qu'on fait**, pour aller au bout :

1. **Le socle écrit la configuration d'Element.** nginx renvoie
   `matrix.mpstar.ma/config.json` au socle, qui la compose de ses propres
   variables (`app/globals.css`, et le thème installé s'il y en a un) :
   pour chaque thème du socle, **un thème Element clair et un sombre**,
   `colors` et `compound` remplis jeton par jeton — fond, texte, texte
   secondaire, primaire, bordures, survol, sélection, non-lu, succès,
   avertissement, danger —, les rayons et la densité du socle, **Fira
   Sans** servie par `mpstar.ma/marque/`. Un changement de couleurs du
   socle passe dans Element sans reconstruire.
2. **Element obéit au socle.** Un **module d'Element** (API de modules,
   intégré à la construction) écoute la page *Discussions* — seule
   origine admise, `az.mpstar.ma` — et applique le thème qu'elle lui
   envoie au chargement et à chaque changement (clair, sombre, système
   résolu par le socle). Le sélecteur de thème d'Element se cache : le
   thème se règle dans le socle seul.
3. **Une feuille d'appoint, pour ce que les jetons ne disent pas** : ce
   qui reste visiblement étranger au socle une fois les jetons posés
   (formes, en-têtes, barres) se reprend dans une feuille de style
   chargée par notre construction d'Element, **courte, chaque règle
   motivée**, relue à chaque montée de version d'Element.
4. **La marque** : nom, logo et icône du centre ; la page d'accueil
   d'Element sautée (la connexion part droit vers le socle) ; Element en
   français par défaut.

**Notre construction d'Element.** Le module et la feuille demandent de
construire l'image nous-mêmes, comme Overleaf : version épinglée, module
et feuille dans ce dépôt, construction en tmux, aucune dépendance tirée
d'ailleurs à l'exécution.

**Chemin écarté** : servir Element sur `az.mpstar.ma`, à l'origine du
socle, pour régler son thème par son objet de débogage
(`window.mxSettingsStore`) — Element partagerait le stockage du socle, et
un détail interne peut disparaître à la version suivante.

**À éprouver** au lot 4 : chaque écran d'Element (liste des salons, fil,
compositeur, réglages, fenêtres) côte à côte avec le socle, clair et
sombre, au téléphone et au bureau ; le basculement de thème dans le socle,
suivi sans recharger.

### Au téléphone (29 oct.)

Element Web replie sa liste des salons à rien sous une certaine largeur
(`#left-panel`, `inert`), et ne garde qu'une poignée à glisser. Au
téléphone (`max-width: 640px`), la feuille d'appoint et le module en font
deux écrans, comme une application :

- **la liste** des salons, pleine largeur, la colonne des espaces à côté ;
- **le salon**, pleine page, un retour à la liste dans son en-tête ; ses
  informations à la place du salon, fermées par leur croix.

Le module marque `azcpge-salon` d'après l'adresse (`#/room/…`), déplie la
liste quand Element l'a repliée, pose le retour. Le texte des messages
va jusqu'aux accusés de lecture ; les annonces de nouveautés d'Element
sont marquées vues (`releaseAnnouncementData`) ; le bandeau des
notifications du bureau est écarté dans le socle, un cadre d'une autre
origine ne pouvant pas les demander.

Une application mobile (Element X…) se connecte par le même `.well-known`
et la même identité. **Sans notification poussée** : Synapse ne sort pas
de son réseau (§ 5), et la passerelle des applications est un tiers.

## 8. Les lots

| lot | ce qui se passe | qui |
| --- | --- | --- |
| 1 — **la doc et les images** | la documentation des versions choisies, l'API de modules d'Element comprise ; les images fouillées ; la configuration écrite | l'agent |
| 2 — **la pose système** | DNS `matrix.mpstar.ma` ; hôte nginx et certificat ; `.well-known` sur `mpstar.ma` | Sadik (`root`), commandes préparées |
| 3 — **Synapse et MAS** | les conteneurs, la base ; le socle client OIDC de MAS ; un compte jetable se connecte | l'agent |
| 4 — **le module *Discussions*** | notre construction d'Element ; Element dans le socle, les mathématiques (§ 6) et les thèmes (§ 7) compris ; vu au téléphone | l'agent |
| 5 — **les comptes** | nés à l'inscription ; ceux d'aujourd'hui posés ; verrouillés au départ | l'agent |
| 6 — **les salons** | les groupes reconduits ; tenus à chaque changement et chaque nuit | l'agent |
| 7 — **la garde** | la base et les médias dans la sauvegarde de la nuit et l'épreuve du mois | l'agent |
| 8 — **en ligne** | bascule ; recette ; une page usager | l'agent, Sadik |

## 9. Ce qu'on ne fait pas ici

- **Les applications mobiles** et leurs notifications poussées (Element
  X) : un chantier à part. Elles se connectent déjà (§ 7, *Au téléphone*), sans
  notification.
- **Les appels** audio et vidéo (Element Call, LiveKit) : un chantier à
  part, s'ils sont demandés.
- **Les ponts** vers d'autres messageries.

## État — 29 oct. 2026

Lot 2 posé par Sadik et vérifié : le certificat de `matrix.mpstar.ma`
(jusqu'au 26 janv. 2027) ; le port 80 renvoie au 443 ;
`mpstar.ma/.well-known/matrix/client` en JSON, ouvert au CORS ; la
fédération et l'administration en 404 ; le reste en 502, rien ne tournant
encore derrière ; la page d'accueil de `mpstar.ma` intacte.
