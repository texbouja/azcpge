# 0.64.4 — Le sujet publié corrigeable

Sadik, 21 nov. 2026 : « Dans Sujets de concours, une fois un sujet
accepté, l'auteur doit pouvoir apporter des modifications/corrections. »

## Ce qui était

0.64.2 arrêtait la modification à la publication : « Publiée, elle ne se
modifie plus. » Le sujet en ligne est une copie, sous la racine du compte
`lms`, que seul qui valide écrit ; l'auteur n'avait plus de prise sur elle.

## Ce qu'on fait

Arbitrages (Sadik, 21 nov.) : **la correction va en ligne aussitôt**, sans
nouvelle validation ; **seule la page se corrige**. La validation porte sur
la conformité des fichiers aux conditions de la plateforme : une fois
accordée, ils restent ceux qu'elle a publiés, texte *Sur site* compris.

- *Mes propositions* : **Modifier** aussi sur une proposition publiée — le
  formulaire, sans ses fichiers ; *Enregistrer* corrige le sujet en ligne.
- Se corrigent : concours, filière, session, épreuve, titre, résumé,
  chapitres. L'en-tête du `Sujet.md` publié se réécrit ; son corps reste.
- La correction s'écrit sous la racine **au nom de qui a publié**
  (`decidePar`) : ce sont ses droits qui y ont déjà servi.
- Changer concours, session ou épreuve **renomme le dossier** du sujet ;
  vers le dossier d'un sujet existant, refusé (`dossier_pris`).
- Un sujet retiré du site entre-temps ne se corrige plus (`introuvable`).

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **corriger** | `modifier` sur une publiée ; *Modifier* dans *Mes propositions* ; `dossier_pris` |
| 2 — **recette** | au téléphone : corriger le résumé d'un sujet publié, puis sa session |
