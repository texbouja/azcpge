# 0.64.1 — Les sujets proposés

Sadik, 26 oct. 2026 :

> *Sujets de concours* s'ouvre aux professeurs, mais la publication reste
> la responsabilité de l'admin. Mettre en place un canal de
> soumission / validation. Un sujet doit avoir une description, un résumé,
> en plus du titre.

Précisé : un formulaire et une file ; tous les professeurs proposent.

## 1. Ce qui est

- Un sujet est un dossier de `Sujets de concours/<Matière>/`, dans les
  Files du compte `lms`, qui porte un `Sujet.md` : son en-tête est la fiche
  (concours, filière, session, épreuve, titre, rédacteur, chapitres), son
  corps le texte *Sur site* ; les PDF du dossier sont les autres liens.
- sisadmin@ seul y écrit (la conformité à la charte) ; il pose les fichiers
  par une tâche, de la machine.
- La fiche n'a pas de résumé.

## 2. Ce qu'on fait

### Le résumé

`resume:` dans l'en-tête du `Sujet.md` ; la carte le montre sous le titre.
Un sujet publié sans résumé n'en montre pas.

### Proposer (tout professeur)

Sur l'écran d'une matière, *Proposer un sujet* ouvre un formulaire :
concours, filière, session, épreuve, titre, **résumé** (exigé), chapitres ;
puis le texte *Sur site* — un `.md` de ses Files ou des Éditeurs — et des
PDF de ses Files. **Rien n'est copié** : la proposition désigne ses
fichiers, qui restent chez lui ; il peut les corriger jusqu'à la décision.
Le rédacteur est l'auteur de la proposition.

*Mes propositions*, sur le même écran : chacune, son état — en attente,
publiée, renvoyée avec son motif —, et *Retirer* tant qu'elle attend.

### Valider (sisadmin@)

*Propositions*, sur le même écran, et une tâche par proposition en attente
dans *Mes tâches*. Chacune s'ouvre : sa fiche, son texte rendu, ses PDF.

- **Publier** : le serveur lit les fichiers au nom de l'auteur et les pose
  sous la racine, dans `<Matière>/<Concours> <Session> — <Épreuve>/` : le
  `Sujet.md` (l'en-tête écrit depuis la fiche, puis le texte) et les PDF.
  Le sujet paraît aussitôt.
- **Renvoyer**, avec un motif, que l'auteur lit dans *Mes propositions*.

## 3. À trancher

1. **Une proposition qui reprend un sujet publié** (même concours, session,
   épreuve) : *Recommandé* : la publier le remplace, et la validation le
   dit avant.
2. **Les sujets déjà publiés n'ont pas de résumé.** *Recommandé* : je
   propose un résumé pour chacun, que tu relis avant de le poser.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | le résumé : la fiche, la carte |
| 2 | proposer : la base (migration additive), les droits, les routes, le formulaire, *Mes propositions* |
| 3 | valider : la file, l'aperçu, *Publier*, *Renvoyer*, la tâche |
| 4 | bascule ; recette sur téléphone |
