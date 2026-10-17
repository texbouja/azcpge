# 0.63 — Les tutoriels

Sadik, 17 oct. 2026 :

> Ajoute un écran *Tutoriels* dans la section Blog du mur. Migre tous les
> articles déjà présents dans cette section. Ensuite crée, pour
> illustration, un article sous le nom « Réduction de Jordan ». Cette
> réduction est hors programme mais tous les outils de base y sont. Tu
> peux t'inspirer de ma publication de même titre dans *Mes cours*, sous
> forme d'un sujet de synthèse.

## 1. Ce qui est

Le blog (0.36) a un écran, *Articles*. Ses trois articles — Markdown,
LaTeX, Files — sont des modes d'emploi de la plateforme : des tutoriels.

## 2. La décision

**Un article appartient à une rubrique** : `article` ou `tutoriel`
(colonne `rubrique` de `lms_articles`). Les deux écrans sont le même blog,
chacun sur sa rubrique : sa recherche, son filtre, ses étiquettes, ses
auteurs. Un article s'écrit dans l'écran où l'on est, et y reste.

Un article s'ouvre à l'adresse de sa rubrique (`/mur/articles/<id>`,
`/mur/tutoriels/<id>`) ; les anciens liens `/mur/articles/<id>` d'un
tutoriel l'ouvrent encore : l'article se lit par son identifiant.

## 3. La migration

`0135-la-rubrique-du-blog.sql` — **additive**, passée **avant** la
bascule : la colonne, `article` par défaut, et les articles existants
passés en `tutoriel`. L'ancien code l'ignore, et ce qu'il écrit entre les
deux est un article.

## 4. L'article « Réduction de Jordan »

Un article, pas un tutoriel : un texte de mathématiques. Tiré du sujet de
synthèse de Sadik (*Mes cours*, publication de même titre), réécrit pour
l'écran — énoncés, démonstrations repliées, exemples. **Posé en brouillon
au nom de Sadik** : seul l'auteur modifie un article ; il le relit et le
publie.

Pour lire le sujet, une tâche du socle lit un fichier de Files au nom du
compte des tâches et le rend au journal (`lire-dans-files`), en lecture
seule.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la rubrique | la migration, puis la bascule : l'écran *Tutoriels*, le filtre par rubrique |
| 2 — lire Files | la tâche `lire-dans-files` |
| 3 — l'article | « Réduction de Jordan », en brouillon |
