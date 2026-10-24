# 0.23.2 — La réclamation ne passe pas inaperçue

Sadik, 25 oct. 2026 :

> Depuis l'écran de la direction (je ne sais pas pour administration), le
> système des réclamations n'offre ni suivi ni possibilité de répondre. Il
> n'y a même pas de quoi « fermer » une réclamation « ouverte ».
> *Mes tâches* doit les montrer chez l'administration et la direction tant
> qu'elles ne sont pas traitées. Le journal doit reporter les réclamations
> et leur statut (ouverte/fermée). Bref, une réclamation ne doit surtout pas
> passer inaperçue.

## 1. Ce qui est

- Droits (migration 0084) : l'administration (`staff`) et `admin`
  *consultent* et *traitent* — répondent, closent ; la direction
  (`superStaff`) ne fait que *consulter*. D'où, chez elle, ni réponse ni
  *Clore*.
- *Mes tâches* ne connaît pas les réclamations.
- Le *Journal* n'a pas de sorte pour elles.
- L'avis par courrier d'une réclamation déposée part aux comptes de
  l'administration seuls.

## 2. Ce qu'on fait

1. **La direction traite** : `superStaff` reçoit `reclamations › traiter`
   (migration 0145, additive).
2. ***Mes tâches*** : à qui traite, une tâche *Réclamation* par réclamation
   ouverte — l'élève, sa classe, l'objet —, chaque jour **jusqu'à sa
   clôture**, sans la limite des sept jours des autres tâches. Elle ouvre
   la réclamation.
3. **Le *Journal*** : une sorte *réclamation*, notée à l'ouverture et à la
   clôture — l'élève, l'objet, l'état. Les réclamations déjà déposées y sont
   reportées, à leurs dates.

## 3. À trancher

1. **L'avis par courrier** d'une réclamation déposée part-il aussi à la
   direction ? *Recommandé* : non — *Mes tâches* la montre à chaque
   connexion ; un courrier de plus par réclamation se lit moins qu'une tâche
   qui reste.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | le droit (migration) ; la tâche ; le journal |
| 2 | bascule, puis le report des réclamations existantes ; recette sur téléphone |
