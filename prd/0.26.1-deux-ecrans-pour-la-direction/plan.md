# 0.26.1 — Deux écrans pour la direction

Sadik, 1ᵉʳ oct., après la recette de 0.26 : le cahier et les publications
ne vivent pas au même rythme. Le cahier est **journalier** ; une publication
couvre un cours **une semaine ou plus**. Les tenir sous une même période,
derrière deux onglets, force l'un des deux à une échelle qui n'est pas la
sienne.

## 1. Ce qui change

| 0.26 | désormais |
| --- | --- |
| un écran *Cours*, deux onglets *Publications* et *Cahier* | **deux écrans** dans la section *Cours* de la barre : *Publications* et *Cahiers de texte* ; plus d'onglets |
| jour, semaine, mois, trimestre partout | *Publications* : semaine, mois, trimestre — **sans jour** ; *Cahiers de texte* : jour, semaine, mois, trimestre |

Le reste de 0.26 tient : une section par cours, tous les cours à l'écran,
le champ de filtre à critères cumulables, un cours vide garde sa section.

## 2. Ce que chaque écran retient

- **le genre de période**, chacun le sien ;
- **les filtres**, communs aux deux : *Maths · MPSI* regardé dans les
  publications l'est encore dans les cahiers.

La route `/api/lms/direction` prend `quoi=publications|cahier` et ne lit que
ce que l'écran montre.

## 3. Les adresses

`/lms/publications` et `/lms/cahiers`. L'adresse de 0.26, `/lms/cours`, ne
désigne plus d'entrée : elle mène à la première, *Publications*.

## 4. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — les deux écrans | la barre, les deux écrans, la route qui ne lit que sa part |
| 2 — recette | la direction, téléphone et poste |
| 3 — les sections pliées | pliées d'abord, le compte à l'en-tête, le toucher déplie |

## 5. Recette (1ᵉʳ oct., en ligne)

Un superStaff jetable, créé par sisadmin@ puis détruit par son id ; téléphone
(iPhone 13) et poste (1400 px).

| contrôle | téléphone | poste |
| --- | --- | --- |
| la barre : *Publications* et *Cahiers de texte*, plus de `/lms/cours` | ✓ | ✓ |
| *Publications* s'ouvre d'abord : semaine, mois, trimestre ; rien du cahier | ✓ | ✓ |
| « Maths » + « MPSI » → MPSI1, MPSI2, MPSI3 | ✓ | ✓ |
| *Cahiers de texte* : jour en plus, son propre genre, les mêmes filtres | ✓ | ✓ |
| une séance finie aujourd'hui : l'en-tête et la ligne disent « sans entrée » | ✓ | ✓ |
| aucun débordement horizontal | ✓ | ✓ |

## 6. Les sections pliées (Sadik, 1ᵉʳ oct.)

Soixante-neuf sections dépliées font un écran sans fin. Elles s'ouvrent
**pliées** ; l'en-tête garde le cours, ses enseignants et son compte
(publications, ou séances faites et sans entrée) ; le toucher déplie.

Recette en ligne, téléphone et poste : 69 sections, toutes pliées ; chacune
garde son compte ; le toucher déplie (séances visibles), un second replie ;
rien ne déborde.
