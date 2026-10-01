# 0.25.1 — Le contenu, tiré du programme

Suite directe de 0.25. Sadik, 1ᵉʳ oct. : la zone *Contenu* du cahier de
textes « gagnerait à offrir une assistance à la saisie, sachant que son
contenu est assez standard et émane du programme officiel ». Un champ de
recherche au lieu d'une zone de texte : on commence à taper, le système
propose, on valide, on recommence ; les entrées forment le contenu du jour.

## 1. Le corpus

Onze programmes officiels transcrits pour azprose (`/home/ubuntu/corpus`) :
mathématiques, physique, chimie, sciences industrielles, informatique — MPSI
et MP. Chaque fichier déclare ses classes (`filiere`), son année (`niveau`)
et sa matière ; ses sections (`##`), ses paragraphes (`###`) et **une puce
de premier niveau par notion du programme**, chacune avec ses intitulés
(`**Hors programme.**`, `**Limite.**`, `**Non exigible.**`).

Il s'embarque **copié dans le dépôt** (`data/programmes/`), tel quel, et se
recopie par un script quand azprose le met à jour (Sadik, 1ᵉʳ oct.).

## 2. Ce que propose la complétion (Sadik, 1ᵉʳ oct.)

- **les notions et les titres** — chapitres et paragraphes — du programme du
  cours : la classe dit l'année (MPSI, MP), la matière dit le fichier ;
- **jamais ce qui est hors programme** ; une notion assortie d'une limite ou
  non exigible est proposée, sa mention montrée comme une donnée ;
- **le texte libre** : valider sans choisir ajoute ce qu'on a tapé. Les
  classes sans programme au corpus (ECS) n'ont que lui.

## 3. Ce qui se garde

Le contenu d'une entrée devient **la liste de ses notions, telles qu'elles
ont été choisies** : leur texte, et pour celles du programme, leur
référence (le programme, le chapitre, le paragraphe). C'est ce qui
permettra plus tard de dire quelle part du programme a été traitée. Le
*Travail* garde son éditeur.

Les entrées déjà écrites ne sont que des essais : elles s'effacent avec
l'ancienne colonne (Sadik, 1ᵉʳ oct.). Dans l'ordre de la maison : la
colonne nouvelle d'abord, le code qui n'emploie qu'elle, puis l'effacement,
seul.

## 4. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — le corpus | les fichiers dans le dépôt, le script de recopie, la lecture en entrées ; ses épreuves |
| 2 — le champ | la recherche, les propositions, la validation, la liste du jour, le texte libre |
| 3 — la frise | les notions du jour dans la frise ; l'ancienne colonne effacée |
| 4 — recette | un professeur de maths, de physique ; une classe ECS ; téléphone et poste |
