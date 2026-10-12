# 0.32.9 — journal

## 11 oct. 2026

**Relevé** : *Files* nomme un nœud d'un autre compte `compte:nœud` (`listAllFileNodesAcrossAccounts`) ; les identifiants JMAP ne portent jamais `:`. Le socle reprend la même convention : un document a le même identifiant dans *Files* et dans l'éditeur. La banque reconnaissait ses documents par un chemin relatif à `Contenu/` (`dansLaBanque`) ; les chemins partent désormais de la racine de *Fichiers*.

**Relevé** (recette en ligne) : dans les Files du compte de recette, `libre.md` et `fig.png` déposés à la racine, hors de `Contenu/`. Aperçu : la formule, l'image du dossier (lue par `getFileContent` de *Files*). *Ouvrir dans l'éditeur* → `?doc=<nœud>` ; fil d'Ariane `Fichiers › libre.md` ; l'image dans la visionneuse ; *Enregistrer* écrit hors de `Contenu/`. Élève DÉMO, au téléphone : *Éditeurs* dans sa barre ; un document créé, modifié, enregistré dans ses Files. Fichiers de recette détruits, `Contenu/` né de la recette compris.

**Relevé** : un même `FileNode/set` ne détruit pas un dossier et ses enfants (`willDestroy`) : le dossier seul, avec `onDestroyRemoveChildren`.

**Contradiction** : non éprouvé — un document partagé en lecture (aucun `.md` partagé visible du compte de recette) ; l'enregistrement refusé rend `lecture_seule` (403), à constater au premier partage réel.

## 2026-10-12

**Décision (Sadik).** Seul le propriétaire écrit : `estASoi` (`reel(f,
id).compte === f.compte`) garde `enregistrerLeDocument`,
`deposerDansLeContenu` et le voisin d'un document neuf ; `GET
/api/lms/contenu/<id>` rend `ecriture`. Avant : un document partagé en
écriture s'écrasait au dernier enregistrement ; partagé en lecture, le
refus ne venait qu'à l'enregistrement (Stalwart, 403). L'éditeur fige
CodeMirror (`EditorState.readOnly`, `EditorView.editable`) et TipTap
(`setEditable(false)`), et ignore un brouillon local resté en cache.
