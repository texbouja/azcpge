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
