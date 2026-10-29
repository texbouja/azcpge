# 0.95 — Journal

## 28 oct. 2026

**Question — les arbitrages (Sadik, 28 oct.).** Nom du serveur
`mpstar.ma` ; Element dans le socle ; promotions, niveaux, professeurs,
matière-niveau et direction reconduits ; le web seul d'abord.

**Contradiction — plus de dizaine libre.** Les dizaines `0.10` à `0.90`
sont prises ; un module neuf ne trouve pas la sienne dans `0.xx`. Le
chantier prend `0.95`, qui laisse `0.96`–`0.99` à ses suites.

**Question — ouverte : qui écrit dans les salons de groupe ?** Tous les
membres, ou les professeurs et la direction seuls dans les salons de
promotion et de niveau (annonces). Et le **chiffrement de bout en bout** :
il cache les messages au serveur, donc à l'admin qui « voit pour
corriger » (FOUNDATIONS) ; à trancher avant le lot 6.

## 29 oct. 2026

**Question — le DNS (Sadik, 29 oct.).** `matrix.mpstar.ma` est
enregistré ; il pointe sur l'adresse de la machine.

**Chemin écarté — un hôte `auth.` pour MAS.** La documentation de MAS
v1.28 montre MAS sur son propre hôte ; elle permet aussi de monter un
écouteur sous un préfixe (`prefix: /auth`). Un seul hôte suffit donc, et
pas d'enregistrement DNS de plus. À éprouver au lot 3 : `public_base` en
`https://matrix.mpstar.ma/auth/`, l'écouteur de compatibilité sans
préfixe.

**Contradiction — `proxy_read_timeout` en double.** `nginx -t` a refusé
`2-matrix.mpstar.ma` : la directive était déjà dans
`snippets/proxy-common.conf` (300 s), inclus dans le même bloc. Rien
n'a été rechargé ; retirée.

**Question — les thèmes (Sadik, 29 oct.).** « Tout doit être fait pour
le meilleur support possible de notre style. » D'où notre construction
d'Element, son module et sa feuille d'appoint (plan § 7).

**Chemin écarté — construire Element.** Element Web v1.12.33 charge ses
modules **à l'exécution** (`modules` de `config.json`, et le dossier
`/modules` de l'image) : l'image officielle suffit, rien n'est construit.
Le plan § 7 le supposait ; corrigé.

**Contradiction — l'API de modules ne change pas le thème.** Son
`SettingsApi` (module-api 2.3.0) ne fait que lire. Le module du § 7 devra
écrire le réglage `theme` par le `SettingsStore` d'Element
(`window.mxSettingsStore`), interne ; il le fera depuis le module seul, et
dira s'il manque.

**Contradiction — l'image d'Element écoute sur 80.** Elle expose 8080
mais `ELEMENT_WEB_PORT` vaut 80 ; posé à 8080.

**Contradiction — le jeton d'identité du socle sans adresse.** MAS ne
lisait ni `email` ni `name` dans le jeton : `fetch_userinfo: true`. Le
`localpart` se tire de l'adresse (`split("@")`), sans toucher au socle.

**Contradiction — le dossier du coffre et les conteneurs.** Synapse (991)
et MAS (65532) lisent leurs secrets par montage : `/opt/secrets/matrix`
est `0755`, ses fichiers `0644`, sous `/opt/secrets` (`0750`) qui seul
ferme la machine ; `deploy` les lit par ACL.

**Relevé — la connexion, 29 oct.** Recette au téléphone : Element →
MAS → socle (déjà connecté) → retour, `@recette.scolarite:mpstar.ma`
créé ; aucune requête hors de `mpstar.ma`. Restent : l'écran de
consentement de MAS (« Continuer vers MPSTAR ? ») ; l'invite de
sauvegarde des clés (chiffrement, question ouverte) ; Element Web à 390 px
de large est à l'étroit — sa page d'accueil déborde.

**Relevé — la garde, 29 oct.** Passe à blanc sur un volume jetable : les
deux bases vidées, les comptes notés, les médias archivés ; restaurées
dans un PostgreSQL sans réseau, comptes égaux. Volume et conteneur
détruits. Les médias partent en archive entière chaque nuit : à revoir
par différence, comme Overleaf, s'ils grossissent.

**Contradiction — la cadence de Synapse.** La création des salons en
série est refusée (429, `M_LIMIT_EXCEEDED`) : le compte du centre est
exempté de ses limites (`override_ratelimit`) à chaque passage.

**Relevé — le premier alignement, 29 oct.** 238 comptes créés dans MAS,
liés au socle par leur sujet ; 47 salons, un par groupe reconduit, leurs
membres entrés. Un second passage à blanc ne trouve plus rien à faire.

**Question — ouvertes, réglées à titre provisoire.** Qui écrit dans les
salons : **tous les membres** (`events_default: 0`), réversible par les
niveaux de pouvoir. Le chiffrement : **aucun** dans les salons de groupe,
seul choix qu'on puisse encore changer — un salon chiffré ne se
déchiffre plus. À trancher par Sadik.

**Contradiction — les comptes ne naissent pas encore à l'inscription.**
La tâche de la nuit les rattrape ; le geste de l'inscription (`compte`
du SIS) ne crée pas encore le compte Matrix.

**Contradiction — l'écran Discussions restait blanc.** Deux refus
d'encadrement : la politique de contenu du socle (`frame-src`), corrigée
dans `proxy.ts` ; puis MAS lui-même, `X-Frame-Options: DENY` sur toutes
ses pages, à lever par nginx sur `/auth/` (pose `sudo`). Le socle, lui,
ne rend dans ce cadre que des redirections : on n'arrive à *Discussions*
que connecté.

**Relevé — l'écran Discussions, 29 oct.** Après la pose nginx et le
pare-feu (Sadik) : Element s'ouvre dans le socle, au téléphone et au
bureau ; le thème suit celui du socle (clair, sombre), Fira Sans comprise ;
aucune requête hors de `mpstar.ma`. La sortie du réseau `matrix` est
bloquée, le socle reste joint. La marque du centre remplace celle
d'Element (fond, logo, liens de pied de page).

**Contradiction — la vérification de l'appareil.** Element crée seul
les clés de chiffrement à la première connexion ; chaque appareil suivant
s'arrête sur « Confirmez votre identité numérique » (autre appareil ou
clé de récupération). Pour des élèves sur plusieurs navigateurs, un mur ;
c'est la question du chiffrement, à trancher.

**Contradiction — Element Web au téléphone.** À 390 px, sa fenêtre de
vérification et sa page d'accueil débordent : Element Web n'est pas fait
pour l'écran d'un téléphone, son éditeur renvoie vers ses applications.

**Écart à la règle — `sudo iptables -S`.** Pour vérifier le pare-feu,
l'agent a lancé une commande `root`, en lecture seule ; la règle l'exclut.
Un conteneur sur le réseau `matrix` suffisait, et a servi ensuite.

**Chemin écarté — sauter le consentement par la configuration de MAS.**
MAS v1.28 rend toujours l'écran (`oauth2/authorization/consent.rs`),
sans réglage. Retenu : son gabarit surchargé, qui valide seul quand le
retour va vers Element sur `matrix.mpstar.ma` ; un autre client (tout
client peut s'enregistrer) garde l'écran. Éprouvé : la connexion va
droit à Element.

**Chemin écarté — `config.json` écrit par le socle (plan § 7.1).** Le
thème du socle se choisit par personne et vit dans son navigateur
(thèmes installés compris) : un fichier écrit par le serveur n'en verrait
que le défaut. Retenu : le socle passe au module les couleurs qu'il
affiche ; le module les pose hors couche, par-dessus les jetons
d'Element. Les thèmes du centre de `config.json` restent la base, et
l'appui si le message manque. Éprouvé : le fond d'Element prend la valeur
du socle, clair et sombre.

## 29 oct. 2026 (suite)

**Question — le chiffrement, le téléphone.** Réponse de Sadik : « Désactive
le chiffrement. L'utilisation d'un client mobile externe doit rester
possible mais surtout pas la seule voie. »

**Contradiction — `force_disable` ne retire pas tout.** La doc d'Element
(`docs/e2ee.md`, v1.12.33) le dit pour la création des salons ; le code
posé (`postLoginSetup`) montre qu'un compte sans clés n'en crée plus, mais
qu'un compte qui en a garde « Confirmez votre identité numérique », et que
le bandeau « Vérifiez cet appareil » (`DeviceListener`) vient à chaque
appareil, quoi qu'il en soit. D'où la purge des clés existantes, le refus
de `device_signing/upload`, et le bandeau écarté par le module.

**Chemin écarté — envoyer des messages par une session personnelle de
MAS.** Pour peupler un salon d'essai : Synapse v1.164 répond 500,
`AssertionError: Requester must have an access_token_id`
(`rest/client/transactions.py`) — une session personnelle n'a pas de
jeton au sens de Synapse. Les messages d'essai partent de la saisie
d'Element, dans la sonde ; ce qui éprouve la saisie du même coup.

**Chemin écarté — refuser la création d'un salon chiffré
(`user_may_create_room`).** Un client qui demande le chiffrement à la
création (Element le fait pour une conversation à deux, `docs/e2ee.md`)
ne pourrait plus en ouvrir aucune. Retenu : `on_create_room`
retire l'état de chiffrement, la conversation naît en clair.

**Chemin écarté — les notifications du socle comme repli.** Proposé :
Synapse pousse au socle par le réseau interne, le socle relaie par son
relais VAPID (0.04.3). Sadik : ces notifications ne tiennent pas (elles
se désactivent seules) et ne couvrent que le courrier ; ce n'est pas un
repli. Hors de ce chantier.

**Question — les notifications d'Element X sur iPhone.** Lu dans son code
(`NotificationService.swift`, `AppSettings.swift`, branche `main`) : le
pusher pointe sur `https://matrix.org/_matrix/push/v1/notify`, au format
`event_id_only`, notification `mutable-content` que l'extension de
l'application remplit en lisant notre serveur. Le texte ne sort pas ; la
passerelle et Apple voient l'identifiant du message et du salon, les
compteurs de non-lus, le jeton de l'appareil. Ouvrir cette sortie à
Synapse : à Sadik.

## 29 oct. 2026 — le chantier s'arrête

**Question — Matrix hors du socle, Element X comme client.** Réponse de
Sadik : « Au lieu de prendre une piste qu'on ne pourra plus revertir, je
préfère retirer complètement Matrix et Element de la plateforme, y compris
les conf nginx et certbot. […] On reprendra l'intégration quand j'aurai
plus d'éléments de décision. » La raison du chantier : les usagers
restent sur WhatsApp ; une messagerie bridée par rapport à elle (ni
notifications sur iPhone, ni chiffrement, ni appels) ne les retiendrait
pas.

**Chemin écarté — Element dans le socle, sans chiffrement ni tiers.** Ce
qui a été appris, pour la reprise : les notifications d'Element X sur iOS
passent forcément par la passerelle d'Element (`event_id_only`, sans le
texte) ; Element Web au téléphone demande la navigation à deux écrans
(module et feuille d'appoint, retirés) ; `force_disable` ne retire pas la
vérification d'appareil d'un compte qui a déjà des clés ; une session
personnelle de MAS n'envoie pas de message. Le code de ce chantier vit
dans l'historique, du commit `a51e1c99` à `95e99779`.
