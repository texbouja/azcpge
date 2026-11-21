# 0.64.4 — Le sujet publié corrigeable

Sadik, 21 nov. 2026 : « Dans Sujets de concours, une fois un sujet
accepté, l'auteur doit pouvoir apporter des modifications/corrections. »

## Ce qui était

0.64.2 arrêtait la modification à la publication : « Publiée, elle ne se
modifie plus. » Le sujet en ligne est une copie, sous la racine du compte
`lms`, que seul qui valide écrit ; l'auteur n'avait plus de prise sur elle.

## Ce qu'on fait

Arbitrage (Sadik, 21 nov.) : **la correction va en ligne aussitôt**, sans
nouvelle validation.

- *Mes propositions* : **Modifier** aussi sur une proposition publiée — le
  même formulaire, rempli ; *Enregistrer* republie.
- La correction s'écrit sous la racine **au nom de qui a publié**
  (`decidePar`) : ce sont ses droits qui y ont déjà servi.
- Changer concours, session ou épreuve **renomme le dossier** du sujet ;
  vers le dossier d'un sujet existant, refusé (`dossier_pris`).
- Un PDF que l'auteur ne joint plus **quitte le dossier** ; un fichier posé
  là par une autre voie n'est pas touché.
- La proposition reste publiée ; sa fiche prend la correction.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **corriger** | `modifier` sur une publiée ; *Modifier* dans *Mes propositions* ; `dossier_pris` |
| 2 — **recette** | au téléphone : corriger le résumé d'un sujet publié, puis sa session |
