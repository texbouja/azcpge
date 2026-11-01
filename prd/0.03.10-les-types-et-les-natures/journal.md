# Journal — 0.03.10, les types et les natures

## 1ᵉʳ nov. 2026 — l'ouverture

**Chemin écarté — renommer les clés existantes.** « Les noms ne sont plus
inscrits en dur dans la base » se lit de deux façons : plus de liste de noms
dans le schéma (les `CHECK`), ou plus de mot comme clé (`cours`, `vacance`).
La seconde réécrirait toutes les séances, les règles, les périodes et le
code qui désigne les natures du socle, pour un gain nul à l'écran. Les
`CHECK` partent, la table les remplace ; les clés existantes restent des
identifiants ; une nature neuve reçoit une clé sans nom.

**Question → réponse (Sadik)** : l'Atelier, *Type* de l'emploi du temps ?
Demandé d'abord, puis : « “atelier” est déjà dans les “Nature” de
l'Agenda, ça lui convient mieux. » Il reste une nature de période ; les
Paramètres permettront de le cocher aussi comme *Type*.

## 1ᵉʳ nov. 2026 — l'épreuve

**Contradiction — une nature d'origine s'effaçait.** L'épreuve a voulu
montrer qu'une nature portée ne s'efface pas, en retirant l'Atelier : rien
ne le portait, et il s'est effacé de la table en ligne. Rétabli aussitôt,
sa clé d'origine (`atelier`) comprise ; aucune séance, règle ni période ne
le désignait. Le défaut est réel : le code désigne des natures d'origine par
leur clé (le devoir et sa matière, le concours blanc et ses semaines).
Désormais seule une nature ajoutée (`n-…`) s'efface ; une nature d'origine
se décoche.
