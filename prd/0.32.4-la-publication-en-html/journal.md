# 0.32.4 — journal

## 10 oct. 2026

**Question** : quand le professeur modifie le document après l'avoir publié, que voient les élèves ? — **réponse de Sadik** : une copie figée ; la mise à jour se fait en joignant de nouveau.

**Question** : à côté du rendu HTML, le PDF reste-t-il ? — **réponse de Sadik** : HTML à l'écran, PDF au téléchargement.

**Relevé** : une pièce est un `FileNode` du compte `lms` (`lms_pieces.noeud`) ; ses octets partent du client (`uploadBlob`), le serveur les pose (`poserLesPieces`) dans le dossier de la publication, ou dans `À venir` si elle est programmée ; le minuteur les y déplace pièce par pièce (`programmee_pour`). Le quota compte l'arbre du dossier (`tailleSous`) : des compagnons posés au même endroit y entrent d'eux-mêmes. L'aperçu de Files connaît déjà le genre `markdown` (rendu de Bulwark, sans KaTeX ni encadrés ni images du dossier) : un `.md` de document doit s'ouvrir dans la visionneuse des éditeurs.
