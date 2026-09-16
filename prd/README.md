# Chantiers

Un dossier par chantier, numéroté **comme une version**. Le numéro donne la
chronologie d'un coup d'œil, dit à quelle étape de la vie du produit le chantier
appartient, et laisse de la place pour insérer sans rien décaler.

```
prd/
  0.01-xxx/
  0.02-yyy/
  0.02.1-insertion-tardive/       ← inséré après coup
  ...
```

**Le majeur dit ce que la plateforme sait faire**, pas la quantité de code
écrit :

| | |
| --- | --- |
| `0.xx` | avant la mise en service — rien ne tourne pour de vrai |
| `1.xx` | le socle est en service : `mpstar.ma` porte les modules |

**Le mineur est le chantier**, dans l'ordre où il a eu lieu. Il est **sur deux
chiffres**, et ce n'est pas de la coquetterie : sans cela `0.10` se rangerait
avant `0.2` dans un `ls`.

**Le troisième segment n'apparaît qu'au besoin** : un chantier inséré entre
deux autres, ou une suite directe qu'on n'avait pas prévue. Il remplace le
suffixe `bis`.

**Un numéro ne se redistribue jamais.** Décaler des voisins rendrait faux d'un
coup tous les renvois croisés.

**Le versionnage est tenu par l'agent.** Sadik n'annonce qu'une chose — « on
passe au prd suivant » ; l'agent choisit et pose le numéro, dans la règle
ci-dessus.

## Le lien avec les versions publiées, et sa limite

Un chantier qui **livre** est étiqueté de son numéro — `prd/0.01-xxx/` devient
le tag `v0.01`. Le lien s'arrête là, volontairement : **un chantier n'est pas
une livraison** — un chantier d'exploration ne livre rien, et une mise en
service peut en regrouper plusieurs.

## L'arbitre

`FOUNDATIONS.md`, à la racine, porte les arbitrages du produit. Ce qui s'y
stabilise descend ici — dans un `plan.md` pour un chantier, dans
`docs/decisions/` pour une décision. Le chantier `0.10` de l'ancien dépôt a
donné `FOUNDATIONS.md` ; son étude est archivée dans `docs/etude-0.10/`.

## Ce que contient un dossier

| Fichier | Qui l'écrit | Ce qu'il porte |
| --- | --- | --- |
| `draft.md` | Sadik | l'intention, en vrac. Le point de départ, jamais réécrit par l'agent |
| `plan.md` | l'agent | le plan technique, **écrit et lu avant toute implémentation** |
| `journal.md` | l'agent | les Questions, Contradictions, chemins écartés — en ajout seul, daté |

Le plan précède le code, toujours. Il dit ce qu'on fait, ce qu'on ne fait pas et
pourquoi, et ce qui reste à trancher. Un chantier dont le plan n'a pas été lu ne
commence pas.

Quand un chantier est livré, son `plan.md` gagne une section d'état plutôt
qu'une réécriture : ce qui était prévu et ce qui a réellement eu lieu ont tous
deux de la valeur.