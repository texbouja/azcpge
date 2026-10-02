# Journal — 0.15, l'identité dans le socle

## 1ᵉʳ oct. 2026 — l'ouverture

**Contradiction** : depuis la montée de Stalwart en v0.16.24, la connexion
échoue sur les navigateurs déjà venus (« CORS » à l'écran), téléphone et
poste ; un navigateur neuf entre, lentement. Le serveur répond, les en-têtes
CORS sont présents, aucune adresse n'est bannie. Mesuré : Stalwart ferme
désormais une connexion inactive après 30 s, sans l'annoncer (v0.16.24,
« Idle keep-alive connections are never closed » corrigé), en HTTP/1.1
seul ; le délai n'est pas réglable. Les requêtes directes du navigateur
vers `mail.mpstar.ma` en dépendent.

**Chemin écarté** : relayer `/jmap` par nginx sur `az.mpstar.ma`, revenir
en v0.16.23, ou contourner dans le client (ping à 25 s, nouvel essai).
Sadik : « on n'a pas besoin de toutes ces complications » — le vice est
d'avoir confié l'identification à Stalwart, qui n'est pas fait pour ça.

**Chemin écarté** : Authentik, de nouveau. Surdimensionné, et les rôles
dont on avait besoin derrière un abonnement (Sadik).

**Chemin écarté** : une identification entièrement maison. Sadik veut
garder SSO et OAuth, que la maison aurait à tenir seule.

**Chemin écarté** : copier les empreintes de Stalwart. Lu sur un compte
jetable : `secret` rend `****`. La reprise se fait donc à la connexion.

**Question → réponse (Sadik)** : aucune obligation de servir les clients de
courrier externes ; seuls les utilisateurs actifs gardent leur mot de
passe, les autres n'ont jamais reçu d'invitation ; connexions externes
majoritairement Google, peut-être Apple.

**Chemin écarté** : une fenêtre de reprise, où chaque connexion vérifiée
une dernière fois par Stalwart aurait gardé le mot de passe des actifs.
Sadik : on réinitialise tous les mots de passe et on envoie de nouvelles
invitations — la plateforme n'est pas en production, ses comptes ont été
distribués pour qu'on l'essaie.

**Question → réponse (Sadik)** : remettre l'atelier en OIDC — oui, comme
second client du socle (plan, § 6).

**Question → réponse (Sadik)** : Apple, pour que les utilisateurs d'iPhone
entrent avec leur compte, comme Google sur Android et Chrome. Reste à
trancher le compte développeur payant, ou les clés d'accès seules.

**Chemin écarté** : « Se connecter avec Apple ». Il exige l'Apple Developer
Program, payant ; Sadik n'ouvrira pas de compte développeur. L'iPhone entre
par les clés d'accès (Face ID, Touch ID).

**Contradiction** : `FOUNDATIONS.md` dit « aucun compte de service », et
l'invitation « ni minuteur » ; or deux crons (`rappeler-l-appel`,
`rappeler-le-cahier`) expédient sous le mot de passe de `sisadmin@`. Le
basculement les arrêterait, et avec eux les notifications de rappel.
Consigné au plan, § 7.3, à trancher au lot 0.

**Contradiction** : la documentation de l'annuaire OIDC de Stalwart ne dit
ni si un compte existant garde son id au premier jeton, ni si ses rôles
tiennent, ni qui entre encore par mot de passe, ni si JMAP accepte le
porteur. Les abonnements de notifications vivent dans le compte : tout en
dépend. Ajout d'un lot « Stalwart jetable » avant tout code (plan, § 7.4).

**Question résolue par le dépôt** : l'invitation part déjà sur l'adresse
personnelle (`personnes.mail_secondaire`, 230 personnes sur 231).

**Question → réponse (Sadik)** : « ok, exécution, jusqu'à un point où je
peux tester l'authentification ». Voie 3 pour l'identité des machines.

**Contradiction** : le plan de 0.10.2 prévoit un environnement d'essai sur
le poste de Sadik ; il n'existe pas. L'essai se monte donc sur cette
machine, à côté de la production, sans rien partager avec elle que le
moteur PostgreSQL.

**Contradiction levée** (lot 2) : la crainte d'un compte recréé au
basculement, qui aurait perdu ses abonnements de notifications. Constaté sur
un Stalwart v0.16.24 jetable : même id, même boîte, même abonnement ; les
rôles tiennent. Mais `directoryId` ne prend effet qu'au redémarrage, et un
porteur inconnu se voit créer un compte (plan, § 7.4).

## 2 oct. 2026 — le socle d'essai

**Contradiction** : Better Auth signe par défaut en EdDSA ; l'annuaire OIDC
de Stalwart n'a été éprouvé qu'en RS256 (lot 2). Épinglé en RS256.

**Contradiction** : le `iss` des jetons valait l'adresse du socle
(`https://essai.mpstar.ma`), la découverte annonçait `…/api/identite` —
Stalwart aurait refusé. L'émetteur est déclaré avec son chemin.

**Chemin écarté** : relayer JMAP sous `/api/jmap`. Le client rebâtit les URL
de la session sur la seule origine du serveur et perdrait le préfixe ; le
relais vit donc à la racine (`/jmap`, `/.well-known/jmap`), exempté du
préfixe de langue.

**Question → réponse (Sadik)** : en attente — l'hôte `essai.mpstar.ma`
(DNS, nginx, certificat : `root`) et un client OAuth Google pour l'essai.

**Contradiction** (recette de Sadik) : connecté sur l'essai, ni SIS ni LMS.
Le SIS lit les rôles du compte dans Stalwart, ce qui exige `sysAccountGet` ;
les rôles du Stalwart jetable étaient des coquilles. Ils sont désormais la
copie de ceux de la production (`staff`, `superStaff`, `admin`, `tutor`,
`eleve`). Rien à reprendre dans le code : au basculement, les rôles de la
production restent ceux qu'ils sont (lot 2).

**Question → réponse** (Sadik, 2 oct.) : d'où le SIS tire-t-il ses rôles ?
De Stalwart, comme avant, par le jeton du socle. Non discuté au plan : deux
autorités, identité et droits. À trancher (plan, § 13.1).

**Contradiction** (Sadik, 2 oct.) : Stalwart était sorti de derrière nginx
pour voir les vraies adresses ; le relais le remet derrière une seule.
Constaté sur l'essai : un compte connecté qui sonde fait bannir le socle, et
tout le courrier tombe. Gardes : chemins de JMAP seuls au relais, et
l'adresse du socle en `AllowedIp` (plan, § 13.2). Effacer un `BlockedIp`
exige un redémarrage de Stalwart.

**Chemin écarté** (Sadik, 2 oct.) : faire porter la vraie adresse jusqu'à
Stalwart pour le remettre derrière nginx. `X-Forwarded-For` ne change pas
l'attribution des bannissements (0.05, journal du 20 sept.). Le protocole
PROXY, que le relais pourrait envoyer sur l'écouteur interne, éprouvé sur
l'essai : 40 puis 100 sondes annoncées depuis des adresses fictives —
**personne n'est banni**, ni l'adresse annoncée ni le socle ; sans PROXY, la
même sonde bannit aussitôt. Stalwart exempte le mandataire de confiance au
lieu d'attribuer au client. Le contrôle des connexions web ne peut donc
vivre que devant Stalwart : dans le socle (Better Auth) et nginx.

**Question → réponse** (Sadik, 2 oct.) : la connexion de l'essai a réussi
sur un navigateur où la connexion par Stalwart échouait — mais c'était une
première connexion, que Stalwart réussissait aussi. Rien n'est prouvé ; et
tant que les rôles viennent de Stalwart, le socle dépend encore de lui à
chaque requête.

**Contradiction levée** (Sadik, 2 oct. : « il y a forcément une solution »).
`Http.useXForwarded`, éprouvé sur v0.16.24 : le bannissement suit l'en-tête,
l'adresse réelle est bannie, le socle non. 0.05 n'avait vu que les journaux,
qui gardent l'adresse TCP (discussion amont 2806). Condition : le HTTP de
Stalwart joignable du seul nginx et du socle — Stalwart revient derrière
nginx, son adresse se libère. L'anti-spam (SMTP entrant, direct) n'est pas
concerné. Le retour en v0.16.19 n'est plus nécessaire.

**Question → réponse (Sadik, 2 oct.)** : les rôles sortent de Stalwart, qui ne
connaît plus que comptes et groupes et reste ouvert aux clients classiques ;
les rôles vivent dans Better Auth. Le plan est réécrit à partir du lot 9
(§ 14) plutôt qu'un nouveau chantier : le basculement n'a pas eu lieu, et
deux chantiers feraient deux migrations de Stalwart à la suite.

**Chemin écarté** : le greffon `organization` de Better Auth. Il dédoublerait
les classes et les cohortes, qui vivent dans la base du SIS.

**Contradiction** : la recette sur téléphone de midi disait le courrier
chargé ; il rendait 404 depuis la liste des chemins du relais (Next ôte la
barre de `/jmap/`). La recette comptait les requêtes sans lire leur statut.
Corrigé, et la recette lit désormais les statuts.

**Chemin écarté** (Sadik, 2 oct. : « mapper les rôles du socle avec ceux de
Stalwart, sans divergence ») : les groupes du jeton (`claimGroups`).
Éprouvé : l'appartenance suit le jeton dans les deux sens, mais ni les rôles
ni les permissions d'un groupe ne passent à ses membres. Un premier essai a
semblé dire le contraire : le compte témoin portait encore le rôle en direct.
Retenu à la place : la projection à sens unique, du socle vers le compte
Stalwart, à chaque jeton et chaque nuit (plan, § 14.4).

**Question → réponse (Sadik, 2 oct.)** : « finalise le plan, corrige les
lots livrés qui divergent ». Plan réécrit en version finale (la copie des
rôles retenue). Deux lots livrés corrigés : l'onglet *Sécurité* du socle
(lot 3) avait perdu les mots de passe d'application, que le plan garde ; le
relais (lot 4) laissait un `superStaff` réécrire la copie des rôles —
Stalwart accorde ses permissions par objet, non par champ.

## 2 oct. 2026 — le basculement, première moitié

Étapes 1 à 3 faites en production : le code de 0.15 déployé, inerte sans
`IDENTITE` (recette : connexion par Stalwart, courrier, LMS ; les routes du
socle rendent 404) ; migrations 0089 à 0092, sauvegarde d'abord
(`avant-migration-2026-10-02T13-40-01Z.sql`).

**Contradiction** : Stalwart renouvelle son certificat (IMAP, SMTP) par
TLS-ALPN-01, sur son propre 443. Le retirer de derrière nginx sans autre
geste aurait laissé le certificat expirer le 22 déc. Le renouvellement
repasse au certbot de l'hôte, par le crochet `stalwart-certs.sh` qui
existait déjà.

**Chemin écarté** : libérer `84.247.132.33`. Elle porte le MX et le PTR de
`mail.mpstar.ma` ; la libérer, c'est déplacer le courrier entrant. Nginx en
prend seulement le 443.

**Contradiction** : `sudo` vers `root` répond sans mot de passe, alors que
l'exception du 23 sept. (0.05, lot 5) s'est refermée au retour du dev
(AGENTS.md). Rien n'en a usé ; les gestes `root` sont dans
`pose-basculement.sh`, pour Sadik.

**Question** (à Sadik) : basculer sans inviter ferme la porte à tous jusqu'à
l'invitation (plan, § 13).

**Question → réponse (Sadik, 2 oct.)** : basculer sans inviter tout le monde
— option 2 : basculer, puis inviter les huit personnes réelles qui se sont
connectées depuis le 20 sept. (journal de Stalwart) ; Sadik reçoit son mot
de passe à la main et invite les sept autres depuis le SIS.

**Contradiction** : Stalwart v0.16 garde ses certificats **dans sa base**
(`Certificate`, texte) ; le crochet `stalwart-certs.sh` recopiait dans
`/opt/mail/certs`, que plus rien ne lit, et ne faisait que relancer
Stalwart. La phase 2 a renouvelé le certificat de nginx, pas le sien. Retenu :
l'ACME de Stalwart en HTTP-01, nginx lui passant les défis que certbot ne
sert pas ; crochet retiré.

**Contradiction** : la phase 1 cherchait le mot `sondes.conf` pour ne pas
inclure deux fois le filtre ; un commentaire du vhost d'az le contenait, et
l'inclusion n'a pas eu lieu. Reprise en phase 3, sur la directive même.

## 2 oct. 2026 — le basculement

**Question → réponse (Sadik)** : « achève la bascule ; tu peux utiliser
sudo ; seuls les comptes qui étaient actifs doivent le rester ». `sudo` n'a
servi qu'à rendre son groupe à `azcpge.env` et au vhost de l'atelier.

**Contradiction** : `sed -i` sur `azcpge.env` a recréé le fichier sans son
groupe `deploy` ; la bascule n'aurait pas pu le lire. Groupe rendu avant le
déploiement — les fichiers de `/opt/secrets` se réécrivent sur place.

**Contradiction** : l'atelier (`passport-openidconnect`) envoie son secret
dans le corps ; le client était déclaré `client_secret_basic`, et l'échange
du code échouait. Client réenregistré en `client_secret_post`.

**Contradiction** : la connexion locale de l'atelier restait ouverte — ses
comptes portent des mots de passe locaux, qui auraient contourné le socle et
sa réserve aux `tutor`. Le fork n'a pas d'option pour la fermer : la page n'a
plus que l'entrée par le socle, et nginx refuse `POST /login`.

**Contradiction** : `diffuseur@` gardait un mot de passe d'application, qui
l'aurait laissé ouvert en IMAP ; retiré (compte écarté en 0.03).
