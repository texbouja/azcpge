# 0.02.1 — la session du socle : journal

Ajout seul, daté. Question / Contradiction / chemin écarté.

## 2026-09-18

**Contradiction — le numéro proposé et celui que la règle donne.** Sadik
suggère `0.01.1`, « ou ce que permet le README ». Le README fait du mineur
« le chantier, dans l'ordre où il a eu lieu », et du troisième segment le
chantier inséré. Le sujet est proche de `0.01` (personnalisation du socle),
mais le travail a lieu **maintenant**, pendant `0.02` et avant `0.03` : c'est
la chronologie qui commande, pas le sujet. Numéro posé : **`0.02.1`**.
L'agent tient le versionnage (README) ; consigné pour que le choix se relise.

**Chemin écarté — greffer ces correctifs sur les chantiers en cours.** C'était
la pente naturelle : la sonde d'admin et le module SIS touchent déjà à la
session. Écarté par Sadik, et la raison tient en deux points. D'abord ces
défauts n'ont rien à voir avec le SIS : les mêler à `0.02` aurait rendu
impossible le reversement amont, qui exige des commits n'entrant dans aucun
fichier maison. Ensuite un correctif de sécurité dispersé sur trois chantiers
ne se relit pas, ne se recette pas, et ne se raconte pas.

**Constat — les quatre défauts sont amont, la preuve est au plan (§ 1).**
`git log 8da218b0..HEAD` sur les fichiers d'authentification ne rend rien :
le fork ne les a jamais touchés. Les quatre existent dans `b526eb14`
(v1.9.2) aux mêmes numéros de ligne. **Ce n'est ni notre code applicatif, ni
notre méthode d'identification** — le courtier écarté n'y changerait rien,
un jeton OAuth vivrait dans la même mémoire de page. Ce que notre
configuration change, c'est la fréquence : deux administrateurs et des
comptes multiples rendent ordinaire un cas que le webmail personnel ne
rencontre presque jamais.

**Correction d'une analyse de la même session.** J'ai d'abord conclu que le
registre de comptes était *vide* au moment du rebond, en déduisant d'un seul
appel sans `?slot=`. Il y en a **deux** (`:1755` et `:2084`) : le second est
le chemin de restauration hérité du temps où Bulwark ne gérait qu'un compte.
La formulation juste est plus simple et n'exige pas un registre vide — deux
chemins antérieurs au multi-comptes parient sur l'emplacement 0. J'ai aussi
avancé que `localStorage` « perdait » son contenu : il est **écrasé** par
l'autre onglet, ce qui n'est pas la même chose — on ne corrige pas un
navigateur, on corrige du code.

**Chemin écarté — le compte actif propre à chaque onglet (`sessionStorage`).**
Il correspondait à l'usage constaté (un compte par onglet) et aurait supprimé
l'écrasement croisé. Écarté par les exigences elles-mêmes : E1 veut qu'une
déconnexion se propage à tous les onglets, E2 qu'aucune session ne survive
sans écran. Isoler les onglets rend les deux **plus** difficiles. Le compte
actif reste partagé, et devient coordonné.

**Question (en attente) — la divulgation de D2.** La faille du cache de
navigation appartient à Bulwark et concerne toutes ses instances. Un avis
privé d'abord, une *pull request* publique ensuite : la forme est claire, mais
sous quelle identité signaler, et avec quel délai avant publication ? Décision
de Sadik (plan § 6 et § 7).

**Question (en attente) — l'onglet oublié.** E2 traite le retour de cache et
la déconnexion explicite. Un onglet laissé ouvert toute une nuit sur un poste
partagé reste une session vivante, et aucune des trois exigences ne le couvre.
Faut-il une expiration d'inactivité, et de quelle durée ? Posée au plan § 7,
hors du périmètre présent.

**Réponse (18 sept.) — « fermer un onglet n'est pas se déconnecter ».** Sadik
revient sur son propre arbitrage : il avait donné comme « standard » qu'une
déconnexion propage, et constate que chez les services grand public la session
survit à la fermeture d'un onglet. Les deux sont vrais et ne se contredisent
pas — l'un est un comportement (la déconnexion explicite tue tout, partout :
c'est bien le standard, E1 tient), l'autre une politique (la session survit à
la fermeture), et c'est la politique que le centre refuse.

**Chemin écarté — « la session meurt quand le dernier écran se ferme ».**
C'était la première rédaction d'E2. Écartée après discussion, pour deux
raisons opposées. **Trop forte** : le socle est aussi le webmail personnel des
enseignants, sur un téléphone qui ferme les onglets tout seul ; une mesure qui
agace se fait contourner, en mots de passe notés et en sessions gardées
ouvertes exprès — on perd alors les deux. **Trop faible** : elle ne voit pas
le cas le plus fréquent dans une salle, celui qui s'éloigne d'un écran resté
ouvert. Remplacée par E2b, une expiration d'inactivité décidée par le serveur,
qui attrape les deux pour un coût moindre. E2 se dit désormais en trois :
E2a (irrécupérable après déconnexion), E2b (expiration d'inactivité),
E2c (aucun identifiant dans le navigateur — périmètre de 0.02.2).

**Constat — D5 et D6, trouvés en creusant la politique.** Le cookie de session
vit **trente jours, sans condition**, et `rememberMe` n'a aucun effet sur lui :
il ne vit que côté client, l'interface promet ce qu'elle ne fait pas. Combiné
à la route qui rend le mot de passe en clair, une machine de salle utilisée une
fois garde la clé du compte pendant un mois.

**Et D6 referme le symptôme d'origine.** Sadik décrivait des déconnexions
« parfois avec le texte *Votre session a expiré*, parfois sans ». Les quatre
appels à `markSessionExpired()` ont été situés : deux sont en fin de chemin de
**restauration** (`:1995`, `:2153`), c'est-à-dire exactement là où le pari sur
l'emplacement 0 (D3) fait échouer la restauration. Le message annonçait donc
notre propre défaut. Les déconnexions muettes, elles, viennent d'une garde de
module qui appelle `redirectToLogin()` sans rien marquer. Les deux variantes
sont expliquées, et par la même racine.

**Observation de Sadik, retenue telle quelle** : l'existence du toast prouve
que la fonction vit déjà dans le code. C'est juste, et la distinction mérite
d'être écrite — **la moitié qui présente existe et est bonne** (toast,
`redirect_after_login`, retour à la connexion) ; **la moitié qui décide
n'existe pas** (rien ne juge qu'une session est inactive). Le lot 6 ne
construit donc que la décision, et réoriente la présentation vers elle.

**Réponse (18 sept.) — le délai d'inactivité : trente minutes.** Sadik
tranche, et assortit la décision d'une limite qu'il faut garder avec elle :
**c'est une mesure de plus, elle ne remplace pas le fait que les utilisateurs
doivent apprendre à se déconnecter avant de quitter un poste.**

La limite n'est pas une formule de prudence, elle a des conséquences de
conception, et elles sont portées au plan (§ 2). Trente minutes, c'est un
cours entier pendant lequel une session reste ouverte : la mesure rattrape
l'oubli, elle ne le couvre pas. Il en découle que **le geste de déconnexion
doit être atteignable sans le chercher** — une expiration automatique doublée
d'un bouton enfoui enseignerait exactement la mauvaise leçon, « ça se ferme
tout seul ».

Il en découle aussi un appui inattendu pour T6.2 : avec le défaut « poste
partagé », le cookie meurt avec le navigateur, donc **fermer le navigateur
devient une sortie valide**. C'est un geste que les élèves font déjà en
quittant une salle ; la politique rencontre l'habitude là où elle est, au lieu
d'en exiger une nouvelle.

**Réponse (18 sept.) — rien ne remonte chez Bulwark, ni correctif ni
signalement.** Sadik tranche : *« Cela vit dans notre fork. Les développeurs
originaux ont peut-être leurs raisons. On a les nôtres. »* La question de la
divulgation, ouverte au plan § 7, est close ; le § 6 est réécrit en
conséquence.

**Ce que la décision déplace, et qui méritait d'être écrit.** La consigne
« aucun lot n'entre dans les fichiers du SIS » était justifiée par la
contribution amont. Elle reste, mais pour une autre raison : à chaque montée
de version de Bulwark il faudra rejouer ces correctifs sur un code qui aura
bougé, et des commits cantonnés à l'authentification se rejouent quand des
commits mêlés se perdent. La propriété survit à la raison qui l'avait fait
naître — c'est pour ça qu'on la réécrit plutôt que de la garder par habitude.

**Et une conséquence pour `0.02.2`, à verser au dossier de la décision à
venir.** Un des arguments que j'avais opposés à la réécriture de
l'identification était le coût de la divergence : un pass-through généralisé
ne se reverse pas en amont et rend les montées de version plus difficiles. La
première moitié de cet argument tombe avec la présente décision — nous ne
reversons rien de toute façon. La seconde tient toujours : plus nous
divergeons, plus une montée de version coûte. L'argument s'affaiblit sans
disparaître, et il faudra le peser ainsi le jour où `0.02.2` s'ouvrira.

**Constat (lot 1) — une épreuve qui passe du premier coup est un résultat.**
La première des trois devait montrer que le registre des comptes survit à une
déconnexion (D4). Elle passe : le registre se vide par mutation d'état, la
persistance réécrivant une liste vide. Le `removeItem('account-storage')` de
`performFullLogout` vise donc une clé qui n'a jamais existé et **ne casse rien,
sauf dans un cas de bord** — une déconnexion complète alors que des comptes
n'ont pas été retirés un à un. D4 était surévalué au plan, et c'est l'épreuve
qui l'a dit. Corrigé dans le commentaire du code, l'épreuve restant comme
caractérisation.

**Constat (T6.2) — une seconde cause aux rebonds, indépendante de D3.** En
branchant `rememberMe`, trouvé que la session ne s'écrivait **que** si la case
était cochée : sans elle, aucun cookie n'existait, et actualiser la page
suffisait à perdre une session vivante. La restauration répondait « pas de
session » parce qu'il n'y en avait jamais eu. Deux causes distinctes
produisaient donc le même symptôme — le pari sur l'emplacement 0 (D3) et
l'absence pure et simple de cookie. Laquelle jouait chez Sadik, la recette le
dira ; les deux sont corrigées.

**Chemin écarté — se servir de `PUT /api/auth/session` comme battement
d'activité.** Il aurait évité une route de plus. Écarté : cette route **rend
le mot de passe en clair** au navigateur. Acceptable pour une restauration,
absurde toutes les cinq minutes. D'où `POST /api/auth/session/activity`, qui
ne rend rien.

**Contradiction (T6.1) — l'expiration ne vaut que ce que vaut son signal.**
Découvert en écrivant la mesure : le socle voit très peu de trafic, puisque le
navigateur parle JMAP **directement** au serveur de courrier. Lire son
courrier quarante minutes ne touche pas cette application. Compter les seules
requêtes qui nous parviennent aurait déconnecté des gens en train de
travailler. D'où un battement explicite, sur geste réel et jamais sur
minuterie seule — un onglet laissé ouvert doit expirer, c'est tout l'objet de
la mesure. **Le pass-through de 0.02.2 rendra ce battement inutile** : le
trafic JMAP sera lui-même le signal. Une raison de plus pour ce chantier-là.

**Réserve levée autrement que prévu (T1.2).** L'épreuve d'attaque bout en
bout devait forcer le cache de navigation depuis Playwright, ce qui ne se fait
pas de façon fiable. Elle n'a pas été écrite : le mécanisme est éprouvé à
l'unité (`components/providers/__tests__/session-guard.test.tsx` — démontage
sur session révoquée, silence sur session vivante, et pas de déconnexion sur
réseau injoignable), et la recette humaine porte le reste (T7.2). C'est la
réserve du plan, tenue telle qu'elle y était écrite.

## 2026-09-19

**Contradiction (lot 7) — la bascule passe, et la recette en ligne montre que
la politique ne tenait presque rien.** Les portes étaient vertes, 301 fichiers
et 3 858 épreuves au vert, l'image déployée et saine. Une vérification de bout
en bout sur l'instance a trouvé **quatre** défauts, tous aux jointures,
qu'aucune épreuve unitaire n'atteignait :

1. **`decryptSession` n'énumérait que trois champs** et laissait tomber `seen`
   et `persist`. L'expiration d'inactivité était donc **inerte** — `seen`
   valait toujours `undefined`, donc jamais expiré, et le cookie se réécrivait
   à chaque appel. Le défaut le plus grave, et celui qui ne se voyait pas :
   tout avait l'air de marcher ;
2. **`getCookieOptions()` porte déjà un `maxAge` de trente jours.** Mon
   ternaire le laissait passer : le cookie restait persistant même sans
   « rester connecté ». Constaté directement — les deux cas rendaient trente
   jours ;
3. **le rafraîchissement d'horodatage reposait un cookie persistant**, ce qui
   aurait promu le cookie de session d'un poste partagé au premier geste de
   son utilisateur. D'où `persist` dans la charge chiffrée : un cookie ne
   renvoie que son nom et sa valeur, le serveur ne peut pas relire sa propre
   durée ;
4. **la connexion n'horodatait pas** : une session jamais restaurée n'aurait
   jamais expiré.

**Ce que cette session apprend, et qui vaut au-delà d'elle.** Les quatre
vivaient entre des pièces chacune correcte — une fonction qui énumère ses
champs, une base d'options qui porte un défaut, un cookie qui ne se relit pas.
Aucune épreuve unitaire ne les voyait, et la suite entière était verte pendant
que la mesure ne mesurait rien. **Une politique de session ne se croit pas sur
parole : elle se constate sur l'instance, cookie en main.** La recette n'est
pas une formalité de fin de lot ; ici elle a trouvé plus que toutes les
épreuves réunies.

**Seconde bascule, et vérification en ligne des trois comportements** :
défaut « poste partagé » → cookie de session, qui meurt avec le navigateur ;
« rester connecté » → persistant, trente jours ; le battement d'activité ne
promeut plus le premier en second. `slots` rend `[0]`, la restauration répond
200, `/fr/sis` et la santé aussi.

**Reste, et ne peut pas se faire ici** : l'expiration à trente minutes demande
une horloge murale — c'est la recette humaine (T7.2), avec la propagation
entre onglets, le retour arrière après déconnexion, et le téléphone.

## 2026-09-23

**Contradiction — la cause du symptôme de Sadik n'était pas dans ce chantier,
et les correctifs du 18 n'y touchaient pas.** Sadik : « Actualiser le site
provoque un sursaut vers la fenêtre de connexion alors que la session est
toujours vivante dans le browser », et « rien n'a jamais marché, c'est juste
que je n'avais pas fait de retour ». Les deux causes trouvées le 18 (le pari
sur l'emplacement, le cookie absent sans « se souvenir ») étaient réelles et
corrigées ; aucune n'était celle-là.

**La cause, démontrée.** `checkAuth` portait une garde :

```ts
if (account.authMode === 'basic' && !account.rememberMe) {
  evictAccount(account.id);
  accountStore.removeAccount(account.id);
  return;
}
```

Elle évince **sans interroger le serveur**. Sa prémisse — « sans se souvenir,
il n'y a rien à restaurer » — était vraie chez l'amont, et **a cessé de
l'être le 18 sept.** avec `48025fc8` : le cookie s'écrit désormais toujours,
la case n'en décide que la durée. Une session de navigateur parfaitement
vivante était donc jetée à chaque rechargement.

**Provenance** : `4400a7ab`, *fix: evict unrecoverable basic-auth accounts on
reload*, **30 avril 2026**, Linus Rath — quatre mois et demi avant le premier
commit d'azcpge (`e46b83b9`, 16 sept.). Ce n'est pas nous qui l'avons écrite,
et c'est pour ça qu'elle a toujours été là.

> **La règle de relecture d'`AGENTS.md` l'aurait attrapée.** Cette garde
> n'était pas une décision : c'était le contournement d'une contrainte d'un
> modèle qui n'existe plus. Un fork hérite de ses raisons autant que de son
> code, et elles périment sans prévenir.

**Ce que notre remaniement y a ajouté**, et que Sadik a vu juste : la garde
d'authentification du module SIS appelle `checkAuth` au montage. « Ma Fiche »
étant devenue la porte du socle (0.12), **chaque rafraîchissement** passe
désormais par là. La garde héritée était sur un chemin de côté ; elle est
maintenant sur le chemin de tout le monde.

**Vérifié sur l'instance avant de toucher au code**, la méthode du 19 : une
connexion par `curl` **sans** « rester connecté » pose bien un cookie de
session (`jmap_session`, sans expiration), et `PUT /api/auth/session` comme
`POST /api/auth/session/activity` rendent **200**. La couche serveur était
donc saine de bout en bout : il ne restait que le client à mettre en cause.

**Chemin écarté — le pare-feu posé le jour même (chantier 0.05).** Les `401`
relevés dans les journaux de nginx tombaient tous dans la fenêtre où ma règle
du 443 était morte, ce qui faisait une corrélation convaincante et fausse :
Sadik a rappelé que le symptôme précède de loin cette pose. Écarté, et il
fallait l'écarter — la corrélation était le genre d'hypothèse qui fait perdre
une session entière.

**Réserve** : la garde ne mord que si le compte porte `rememberMe: false`.
Que ce soit bien le cas de Sadik reste à confirmer par lui ; si sa case est
cochée, le défaut corrigé ici est réel mais n'est pas le sien, et il faudra
chercher ailleurs.
