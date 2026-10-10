# 0.32.2 — Les encadrés

Sadik, 10 oct. 2026 : les *callouts* d'azprose dans l'éditeur Markdown,
autant que possible, et la possibilité de définir de nouveaux types dans
les Paramètres de `sisadmin@`. Et des **sections pliables** dans le rendu
— démonstrations, solutions — en place, visibles seulement dépliées ; une
piste : en faire des encadrés d'un style à part.

## Ce que fait azprose (relu le 10 oct.)

- La syntaxe d'Obsidian : `> [!type] Titre`, puis le contenu en citation ;
  le greffon `markdown-it-obsidian-callouts`.
- `[!type]+` déplié, `[!type]-` replié ; **tout encadré se plie** d'un clic
  sur son titre.
- Des types à soi, en plus de ceux d'Obsidian : `theorem`, `proposition`,
  `definition`, `remark`, `example`, `exercise` — un libellé, une couleur,
  une **numérotation** (*théorèmes* ou *exercices*, par compteurs CSS).
- Des types ajoutés dans les réglages ; `> [!` les propose à la frappe.

## Ce que le chantier livre

- **Le même rendu** dans la visionneuse : les mêmes noms de types (un
  document passe d'azprose à la plateforme), les libellés en français, la
  numérotation, le pliage, les couleurs, en clair et en sombre.
- **Deux types pliés d'eux-mêmes** : `proof` (*Démonstration*) et
  `solution` (*Solution*), d'un style à part (filet en tirets, discret) —
  la réponse à la deuxième demande. Tout type peut l'être : *plié par
  défaut* est une propriété du type ; `+` et `-` l'emportent.
- **Les types du centre** : *Paramètres › Encadrés*, à l'administration
  seule — libellé, couleur, numérotation, plié par défaut ; ajouter un
  type, retirer un type ajouté. Les types intégrés se règlent, ne se
  retirent pas. Une règle du centre, gardée en base, non une préférence du
  navigateur.
- **L'éditeur** : `> [!` propose les types ; un bouton de la barre en pose
  un.
- **Le PDF** (Typst) : un encadré y devient une citation au titre gras,
  numéroté (*Théorème 2 — Valeurs intermédiaires*) ; plié ou non, son
  contenu s'imprime.
- **Le texte riche** garde le marqueur `[!type]` d'un aller-retour.

## Lots

| lot | |
| --- | --- |
| 1 | les types : intégrés, du centre, leur API et leur CSS |
| 2 | le rendu : le greffon, le pliage, la numérotation |
| 3 | *Paramètres › Encadrés* |
| 4 | l'éditeur : la complétion, le bouton |
| 5 | le PDF, et le texte riche |
