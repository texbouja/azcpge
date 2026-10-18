# 0.62 — Les témoignages vivent dans Files

Sadik, 17 oct. 2026 :

> Assure-toi que la plateforme tire ses sources de Files, on pourrait alors
> retirer témoignages du repo.

## 1. Ce qui est

Depuis 0.61, l'écran lit le **texte** de chaque fichier dans *Files*, mais
la **liste** — les années, les planches, l'avant-propos — vient encore du
dépôt (`data/temoignages/`) : un fichier ajouté dans *Files* ne se voit pas,
et le dépôt retiré, l'écran serait vide. La tâche de 4 h 15 recopie le dépôt
dans *Files*, et garde ce qui y a été corrigé : deux sources, et une
correction de la plateforme que le dépôt ne revoit jamais.

## 2. La décision

***Files* est la seule source des témoignages.** Le dossier partagé
`Témoignages/<année>/` *est* le recueil : un dossier par session, un
avant-propos (`Avant-propos.md`), une planche par fichier Markdown. On y
corrige, on y ajoute ; l'écran le montre dans la minute.

Le dépôt n'en garde rien : ni les textes, ni la tâche qui les recopiait.
Les programmes officiels (0.38, 0.61) ne changent pas.

## 3. Ce que l'écran lit

Sous la racine *Témoignages* (`racine:Temoignages` de `lms_dossiers`) :

- un dossier dont le nom est une année (`2025`) est une session ;
- son `Avant-propos.md` est l'avant-propos ;
- tout autre `.md` dont l'en-tête porte `concours` et `epreuve` est une
  planche ; l'identifiant d'une planche est son nœud.

Un fichier ajouté par sisadmin@ n'a pas de ligne dans `lms_dossiers` :
qui peut le corriger se lit par son ascendance — un nœud sous la racine
*Témoignages*.

*Files* muet : l'écran n'a rien à montrer, et le dit par une erreur ; il
n'y a plus de repli.

## 4. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — l'écran lit *Files* seul | la liste et les textes viennent de *Files* ; `peutCorriger` par l'ascendance ; le dépôt est encore là, et ne sert plus qu'à la tâche |
| 2 — le dépôt s'efface | `data/temoignages/` sort de git (la copie locale reste, ignorée), le `Dockerfile` ne la copie plus ; la tâche de la nuit ne garde que le partage de la racine |

Lot 1 se bascule et se vérifie à l'écran avant que lot 2 ne s'écrive :
on déploie ce qui tolère les deux formes, puis on retire.
