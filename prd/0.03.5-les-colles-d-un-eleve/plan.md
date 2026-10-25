# 0.03.5 — Les colles d'un élève

Sadik, 25 oct. 2026, sur *SIS › Colloscope* vu par la direction :

> - *Bornes* a mieux sa place à gauche d'*Importer*.
> - Il manque un écran qui liste tous les élèves et leurs colles de la
>   semaine. Je suggère d'ajouter une vue *Par élève* à côté de *Table* et
>   *Semaine*. La vue doit être filtrable par nom d'élève.
> - Quand la vue *Semaine* est active, les boutons des classes remettent la
>   vue sur la semaine en cours ; j'aurais préféré que la semaine reste
>   celle choisie.
>
> Dans les simulations, section *Programme* : un champ de recherche avec
> complétion et validation au lieu de la liste déroulante pour choisir un
> élève. La vérification de la disponibilité se fait à la validation.
>
> PS : en programmant les simulations de cette semaine, la plateforme m'a
> averti qu'un élève avait déjà une colle dans le même créneau. Aucun écran
> ne dit quelles colles un élève passe dans la semaine.

## 1. Ce qui est

- *Bornes* est dans la barre des vues, poussé à droite ; *Importer* dans
  la barre du haut.
- La vue *Semaine* garde sa semaine en elle-même ; changer de classe la
  remonte, et elle repart de la semaine en cours.
- Les colles datées d'une classe disent leur groupe de colle, jamais les
  élèves. Le groupe d'un élève se lit dans `groupes_de_serie`.
- Le programme des simulations choisit l'élève dans une liste déroulante,
  par classe ; le choix écrit aussitôt (avec l'aperçu de ce que l'élève a
  déjà à cette heure, 0.03.3).

## 2. Ce qu'on fait

1. ***Bornes*** passe dans la barre du haut, à gauche d'*Importer*.
2. **La semaine choisie** se garde au niveau de l'écran : changer de
   classe, ou passer de *Semaine* à *Par élève*, la conserve.
3. **La vue *Par élève*** : les élèves de la classe, par nom ; pour chacun,
   son groupe et ses colles de la semaine — jour, heure, matière, colleur,
   salle. Un champ filtre par nom ; les filtres matière et colleur valent
   aussi. Les colles reportées (vacances) n'y sont pas : elles sont
   ailleurs (*À rattraper*, vue *Semaine*). La route des colles datées
   rend aussi, sur demande (`?eleves=1`), les élèves de la classe et leur
   groupe — l'écran n'est ouvert qu'à la direction, à l'administration et
   à `admin`.
4. **L'élève d'une simulation** : un champ avec complétion (nom, classe,
   nombre de simulations) ; une proposition retenue se **valide** (Entrée
   ou ✓), et c'est la validation qui vérifie et écrit, avec l'aperçu
   d'aujourd'hui. Échap rend le nom affecté.

## 3. À trancher

1. **Le filtre par nom** ne cherche que dans la classe montrée.
   *Recommandé* : oui — la vue est sous les boutons de classe ; un élève se
   trouve en une classe, et le programme des simulations dit la classe.
2. **Le groupe d'un élève** est celui d'aujourd'hui, même pour une semaine
   passée : `groupes_de_serie` ne garde pas d'historique. *Recommandé* :
   s'en tenir là ; un changement de groupe en cours d'année est rare.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | *Bornes* ; la semaine gardée ; la vue *Par élève* |
| 2 | l'élève d'une simulation, par complétion |
| 3 | bascule ; recette sur téléphone |
