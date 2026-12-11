# 0.22.21 — L'ajustement des colles en option

Sadik, 11 déc. 2026 : « La note d'explication sur le calcul des moyennes des
colles doit être cachée maintenant. Il devrait être possible d'activer ou
non l'application des biais depuis les paramètres. Le calcul des biais
lui-même doit être géré en autonomie côté serveur quand l'option est
activée. L'option doit avoir son propre écran dans Paramètres/SIS et ne doit
être accessible en écriture qu'à la direction et en lecture aux
enseignants. »

## Ce qui était

0.22.20 : l'ajustement par le biais des colleurs était toujours en marche ;
seule une liste de matières gardées brutes y échappait. Le réglage et le
tableau des biais vivaient dans *Paramètres › SIS › Coefficients*, à la
direction seule. *Relevés de colles* expliquait le calcul dans un encadré.
Le 10 déc., la direction a renoncé au biais : toutes les matières de colle
ont été déclarées brutes, faute d'un interrupteur.

## Ce qu'on fait

- **Une option du centre**, `colles_ajustement` : `actif` ou `inactif`.
  Absente, l'ajustement reste en marche (la règle de 0.22.20).
- **Coupée, rien ne se mesure** : aucun biais n'est calculé, la moyenne de
  colles est celle des notes. **En marche, le serveur mesure seul** les
  biais à chaque lecture (0.22.20), sur les matières qui ne sont pas
  gardées brutes.
- **Un écran à lui**, *Paramètres › SIS › Colles* : l'option, puis, en
  marche, les matières gardées brutes, et, pour la direction, le tableau
  des biais. Il quitte *Coefficients*.
- **Ses droits** (écran `colles_ajustement`, migration 0202) : la direction
  et sisadmin@ écrivent ; les enseignants et la scolarité lisent l'option
  et les matières brutes — les biais d'un collègue restent à la direction.
- **L'encadré du calcul**, dans *Relevés de colles*, ne se montre que
  l'ajustement en marche.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **l'option** | la clé, le calcul qui s'en remet à elle, l'écran *Colles* et ses droits, l'encadré qui se tait |
| 2 — **az** | l'option coupée ; la liste des matières brutes rendue à celle du 29 nov. (chimie, anglais, CAT) |
