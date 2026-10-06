# 0.22.7 — journal

## 6 oct. 2026

**Question** — Sadik : au colloscope, passer de *Table* à *Semaine* puis
revenir à *Table* ne rend pas la table seule — la semaine reste à l'écran,
la table s'ajoute dessous (capture).

Cause : la vue *Semaine* et les actes de la classe (*Intégrer*, *Publier*)
sont deux frères de **même clé React** (`${nature}-${classeId}`, depuis
0.14, lot 6, 27 sept.). Au retrait de la semaine, React retire l'un pour
l'autre : les actes partaient, la semaine restait. Seuls ceux qui écrivent
le colloscope ont les actes : le défaut ne touchait qu'eux.

**Chemin écarté** — la recette de mon premier essai ne cherchait que la
table revenue, pas la semaine partie : elle a conclu à tort que tout allait.
La vérification regarde désormais l'absence de la navigation de semaine.
