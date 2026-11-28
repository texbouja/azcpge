# 0.13.6 — La grille unique des notes

Sadik, 28 nov. 2026 : « Dans *Saisie des notes*, fusionner la grille de la
saisie et celle de l'affichage. Seules les colonnes de la saisie sont
actives, les autres s'en déduisent et sont recalculées à la volée : note
harmonisée et rang. Les infos de l'harmonisation figurent avant la grille.
Ajouter des boutons de tri comme ceux des bulletins. Le sélecteur de classe
adopte la multi-sélection. Vérifier que si Note Min ou Note Max est absente,
le barème total est utilisé pour calculer la note sur 20. Si aucune de ces
données n'est présente, erreur indiquant d'en renseigner au moins une.
Prendre en considération la fonction d'import depuis fichier externe : à
l'extrême n'importer que les notes brutes. »

## Ce qui était

Deux listes l'une sous l'autre : la grille de saisie (0.13.5) et, dessous,
la feuille de l'épreuve (note sur 20, rang, correcteur, note brute), relue
au serveur. La note sur 20 n'existait qu'avec la fourchette entière (note
minimale **et** maximale) : sans elle, la colonne restait vide et la moyenne
ignorait le devoir.

## Ce qu'on fait

- **Une grille** : l'élève, la note brute et le correcteur — les seules
  cases qui se saisissent —, puis la note sur 20 et le rang, recalculés à
  chaque frappe dans la page. La feuille du dessous disparaît pour qui saisit
  (elle reste, en lecture, pour qui ne saisit pas).
- **L'harmonisation en tête** : copies, absents, étendue brute et moyenne,
  note sur 20 la plus basse et la plus haute — ou l'erreur.
- **L'échelle de la note sur 20**, la même partout (grille, feuille, relevés,
  conseil, bulletin, *Rendre*) :
  - note minimale **et** maximale → l'harmonisation, comme avant ;
  - l'une des deux manque → **la note ramenée au barème** (brute × 20 /
    barème) ;
  - ni fourchette entière ni barème → **pas de note sur 20**, et l'écran
    demande d'en renseigner au moins un.
- **Le tri** : par élève (alphabétique) ou par note, un clic puis l'autre
  sens ; *Tri par classe*, coché d'emblée, garde les classes groupées.
- **Les classes** : plusieurs se cochent à la fois ; aucune, toutes.
- **L'import** : le fichier peut ne porter que les notes brutes (et de quoi
  reconnaître l'élève) ; la note sur 20 et le rang se déduisent, jamais lus.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **l'échelle** | la règle commune ; la feuille, les relevés, le conseil, *Rendre* la suivent |
| 2 — **la grille unique** | /20 et rang à la volée, l'harmonisation en tête, le tri, les classes multiples |
| 3 — **recette** | au bureau et au téléphone : une épreuve de deux classes, sans fourchette puis avec |
