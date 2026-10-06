# 0.22.9 — journal

## 6 oct. 2026

**Question** — les choix 1 à 9 du plan (PDF entier ou une page, inclusion
en bloc, nom inconnu visible, aucune image extérieure, noms non
renommables, dépôt gelé à la clôture, partage des seuls fichiers inclus,
outillage des éditeurs, reprise des planches *Fichier*). Réponse de
Sadik : confirmés ; pour TipTap, **un bouton suffit** — pas de liste à la
frappe, pas de `![[` : c'est homogène avec le paradigme visuel du texte
riche.

**Contradiction** — l'API du lot 2 n'accepte plus le mode *Fichier* que
l'écran en ligne envoie encore : la bascule attend l'écran du lot 3, et les
deux partent ensemble. La migration 0114, elle, est passée le 6 oct. — le
code en ligne lit sans peine les planches qu'elle a reprises (Markdown).

**Relevé de recette** — 6 oct., par `recette.scolarite@` (rôle porté à
`superStaff` le temps de la recette), *Voir comme › Colleur* de
démonstration, colle DÉMO du 5 oct. :

- *Fichiers* : une image déposée, nommée, comptée (taille, planches qui
  l'incluent) ; au téléphone, sans débordement.
- *Markdown* : `[[fig` propose `figure.png` ; le choix écrivait
  `![[figure.png]]]]` — CodeMirror ferme `[[` d'office. Corrigé
  (`c6ec9d63`), revu : `![[figure.png]]`.
- L'aperçu compose l'image à sa place, entre les textes ; elle s'étirait
  sur toute la largeur. Corrigé (`4a0419d0`) : sa taille, ramenée à la
  largeur au besoin.
- *Markdown → Texte* : « Le contenu de « Markdown » sera perdu. » ;
  *Insérer un fichier* pose le bloc `▣ figure.png` ; gardé au rechargement.
- Retirer : « « figure.png » est inclus dans 2 planches… » (refusé).
- *Évaluer* : l'énoncé montre le texte et l'image.

Nettoyage : le dépôt retiré par sa route (fichier du Drive compris), la
démonstration reposée, mot de passe, sessions et rôle rendus, recomptés.
La repose ne savait pas le dépôt : elle l'efface désormais.

**Question** — Sadik, après la livraison : *Fichiers* n'a plus sa place
parmi les onglets ; une section sous l'éditeur, au-dessus du programme de
colle. Fait (`82d469e3`) : les onglets ne portent que les deux modes de la
planche. Vu en ligne au poste et au téléphone, sans rien écrire ; mot de
passe, sessions et rôle de recette rendus.

## 7 oct. 2026

**Question** — Sadik : nommer un scan, avec un nom proposé, `scan-01.png`.
Fait (`e30c02e4`) : le scanner porte un champ *Nom*, prérempli par l'écran
qui l'ouvre ; au dépôt, le premier `scan-NN.pdf` libre. **PDF, pas PNG** :
le scanner compose toutes ses pages en un PDF. Vide, le nom du serveur
reste ; `.pdf` s'ajoute s'il manque. Recette au téléphone (colleur de
démonstration) : `scan-01.pdf` déposé, `scan-02.pdf` proposé ensuite,
« Figure du sujet » devenu `Figure du sujet.pdf`. Les deux retirés par la
route, la démonstration reposée, la recette rendue.

**Contradiction** — Sadik, 6 oct. au soir, en MP\* : *Fichiers* refuse tout
dépôt, téléversé ou scanné (« Fichiers refusés »). Relevé : le fichier va
dans `Colles/MP*/<semaine>`, et Stalwart refuse un nom qui porte `*`, `?`
ou `:` — essayé sur le Drive du compte des tâches (dossiers d'essai
effacés) : « Name contains a forbidden character ». Aucun nœud du Drive ne
porte de `*` : le dossier « MP* » n'a jamais pu naître. La recette, faite
en classe DÉMO, ne pouvait pas le voir. Correction au seul endroit où un
nom entre au Drive (`nomPourLeDrive`) : les caractères interdits des
systèmes de fichiers courants deviennent un tiret — `Colles/MP-/…`. Vaut
pour tout le LMS : un titre de publication « Pourquoi ? » échouait de même.

**Question** — Sadik : dans TipTap, comment indiquer la page d'un PDF du
dépôt ? Réponse : pas encore — le bloc d'inclusion sait porter une page,
rien à l'écran ne la pose ; en Markdown, `![[sujet.pdf#2]]`. Proposé : un
champ *Page* au choix d'un PDF, et la page modifiable sur le bloc.
**Remis à plus tard** (Sadik, 7 oct.).

**Relevé avant le retrait des colonnes** (7 oct.) : 69 planches ;
`fichier`, `fichier_nom`, `riche` vides ; `markdown` porte 18 copies de
0113, dont 16 identiques à `source` et 2 plus anciennes que lui (MP\*,
*Planche 07*, retouchée le 6 au soir) — rien que `source` ne garde. Aucune
planche hors des modes Texte et Markdown.

**Relevé** — lot 7 : la bascule du lot 6 (`c704b8fa`) d'abord, sans erreur
au journal d'application ; puis 0115, sauvegarde prise avant. Après :
`colles_planches` = id, creneau_id, semaine, mode, source, auteur, cree_le,
modifie_le, eleve_id ; 69 planches ; santé 200, aucune erreur.

**Contradiction** — 7 oct. : la purge des essais (`lib/taches/purger-les-avis.ts`,
lancée à la main, aucun minuteur) lisait `colles_planches.fichier`, retirée
par 0115 : elle échouait — sans dommage. Corrigée à rebours de ce qu'elle
aurait fait : elle tient pour référencés les fichiers du **dépôt**
(`colles_depots.noeud`) ; lue telle quelle sur l'ancienne colonne vide, elle
aurait pris tous les fichiers du dépôt pour orphelins.

**Question** — Sadik : *Mes tâches* ne montre plus rien. Relevé : rien n'y
est dû à cet instant (23 h 37) — planches du lendemain complètes (3/3),
cahiers écrits ; l'appel et le cahier de 8 h paraissent à leur heure.
L'écran dit sa liste vide ; pas de régression.
