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
