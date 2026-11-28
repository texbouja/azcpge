# 0.13.6 — journal

## 28 nov. 2026

**Question → réponse (Sadik) — lue telle quelle.** « Si Note Min ou Note Max
est absente, le barème total est utilisé […] Si aucune de ces données n'est
présente, erreur ». Lu : fourchette entière → harmonisation ; sinon barème →
brute × 20 / barème ; sinon refus `echelle_manquante`. `notesSur20`
(`lib/sis/calcul.ts`) porte la règle ; la suivent la feuille, les relevés
(`grillesDesMoyennes`, donc conseil et bulletin), les appréciations, *Rendre*
(qui exigeait la fourchette entière) et la grille.

**Contradiction — `sansEchelle`.** Une épreuve sans fourchette sortait des
moyennes et des trous du gel ; avec un barème, elle y entre désormais.

**Import.** L'en-tête se reconnaît à l'égalité exacte (`normaliserEntete`) :
« Note /20 », « Rang » ne se lisent pas pour « NOTE ». Un fichier peut ne
porter que l'identité et la note brute ; rien de déduit ne s'importe.

**Chemin écarté — garder la feuille sous la grille pour qui saisit.** Deux
listes des mêmes copies ; la grille porte /20 et rang à la frappe. La
feuille reste à qui lit sans saisir (le professeur qui signale une note).
