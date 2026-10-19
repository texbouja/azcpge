# 0.70.2 — Files et JupyterLite

Sadik, 19 oct. 2026 :

> Le chantier suivant est de créer un pont entre Files et JupyterLite. Je me
> contenterais de la possibilité d'ouvrir un fichier `.ipynb` depuis Files
> dans JupyterLite et inversement d'un patch qui permet de sélectionner
> Files quand on veut ouvrir ou enregistrer un fichier depuis JupyterLite.

**Suspendu** (Sadik, 19 oct.) : rien ne change pour l'instant. Une solution,
si elle vient, vaudra pour Overleaf et JupyterLite à la fois, au moins dans
ce que l'utilisateur voit (journal).

## 1. Ce qui contraint

- **JupyterLite ne joint pas le socle** : sa politique de contenu
  (`connect-src 'self'`, 0.70) l'interdit ; la garde d'origine du socle
  (0.41) refuserait de toute façon une écriture venue de `py.mpstar.ma`.
- **Le socle ne passe rien à l'onglet qu'il ouvre** :
  `Cross-Origin-Opener-Policy: same-origin` sépare `py.mpstar.ma` de la
  page qui l'ouvre (`window.opener` nul).
- **JupyterLite reste tel quel**, autant que possible (0.70) : ce qu'on lui
  ajoute passe par ses points d'extension publics, jamais par un correctif
  de son code.

## 2. Le pont

**Une page du socle, encadrée dans JupyterLite** : `az.mpstar.ma/pont-files`.
Elle seule touche à Files, avec la session de qui l'ouvre : ses requêtes
sont de même origine que le socle. Elle parle à JupyterLite par
`postMessage`, chacun vérifiant l'origine de l'autre — la page d'exécution
de 0.70.1, en sens inverse.

- elle n'accepte d'être encadrée que par `py.mpstar.ma`
  (`frame-ancestors`), qui l'ajoute à son `frame-src` ;
- encadrée sous `require-corp` (COEP de `py.mpstar.ma`), elle sert les
  en-têtes que cela exige — à vérifier au lot 1.

**Ce que le pont permet** — la question de Sadik (journal) : un notebook
approuvé exécute du JavaScript dans la page de JupyterLite, et pourrait
parler au pont.

- **le sélecteur** (recommandé) : le pont **montre** Files — le choix d'un
  fichier, ou d'un dossier et d'un nom — dans une fenêtre du socle, au-dessus
  de JupyterLite. Il ne lit et n'écrit que ce que l'élève vient de désigner,
  et ce qu'il a ouvert ainsi (*Enregistrer* y revient). Aucun code ne
  parcourt Files de lui-même ;
- **un lecteur Files** dans le panneau de JupyterLite : Files parcouru comme
  un disque, ouvert et enregistré librement. Plus confortable ; mais le pont
  répond alors à toute demande venue de la page.

## 3. Les deux sens

**De Files vers JupyterLite** : sur un `.ipynb`, *Ouvrir dans JupyterLite*
(menu du fichier). Le socle émet un jeton à usage unique et de courte durée,
lié à ce fichier et à l'élève, et ouvre
`py.mpstar.ma/…?azcpge=<jeton>` ; JupyterLite demande le fichier au pont,
qui ne rend que celui du jeton. Il s'ouvre, et *Enregistrer* le réécrit dans
Files.

**De JupyterLite vers Files** : dans le menu *File* de JupyterLite,
*Ouvrir depuis Files…* et *Enregistrer dans Files…* ; le notebook ouvert
depuis Files s'y réenregistre (Ctrl+S).

**Côté JupyterLite**, une extension précompilée, par les points d'extension
de JupyterLab 4.6 : des commandes, des entrées de menu, un cadre caché vers
le pont. Les notebooks restent par ailleurs dans le navigateur, comme
aujourd'hui.

## 4. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la doc | JupyterLab 4.6 et JupyterLite 0.8.6 : commandes, menus, ouvrir un document depuis son contenu, enregistrer ailleurs ; la chaîne `@jupyter/builder` ; un cadre d'une autre origine sous COEP `require-corp` ; consigné avant tout code |
| 2 — le pont | la page du socle, le sélecteur de Files, le protocole ; l'épreuve : sans geste de l'élève, rien ne se lit ni ne s'écrit |
| 3 — l'extension | *Ouvrir depuis Files…*, *Enregistrer dans Files…*, *Enregistrer* vers Files ; construite dans l'image |
| 4 — depuis Files | *Ouvrir dans JupyterLite*, le jeton ; vérifié au téléphone |
