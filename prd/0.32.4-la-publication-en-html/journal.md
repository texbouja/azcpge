# 0.32.4 — journal

## 10 oct. 2026

**Question** : quand le professeur modifie le document après l'avoir publié, que voient les élèves ? — **réponse de Sadik** : une copie figée ; la mise à jour se fait en joignant de nouveau.

**Question** : à côté du rendu HTML, le PDF reste-t-il ? — **réponse de Sadik** : HTML à l'écran, PDF au téléchargement.

**Relevé** : une pièce est un `FileNode` du compte `lms` (`lms_pieces.noeud`) ; ses octets partent du client (`uploadBlob`), le serveur les pose (`poserLesPieces`) dans le dossier de la publication, ou dans `À venir` si elle est programmée ; le minuteur les y déplace pièce par pièce (`programmee_pour`). Le quota compte l'arbre du dossier (`tailleSous`) : des compagnons posés au même endroit y entrent d'eux-mêmes. L'aperçu de Files connaît déjà le genre `markdown` (rendu de Bulwark, sans KaTeX ni encadrés ni images du dossier) : un `.md` de document doit s'ouvrir dans la visionneuse des éditeurs.

**Relevé** (recette en ligne, 10 oct., par *Voir comme* le professeur DÉMO) : un document de Contenu (formules, théorème, démonstration, `![[figure.png]]`) joint depuis Contenu et publié dans DÉMO · Maths : trois lignes en base (le `.md`, son PDF et l'image rattachés), une seule ligne à l'écran. Ouvert au téléphone (390 px) : KaTeX (3 formules), *Théorème 1*, démonstration repliée, l'image lue dans `lms` ; PDF téléchargé (`Recette publication.pdf`) ; mode présentation, pager ; Échap ferme. Retrait du document : ses trois lignes et ses trois fichiers partis. Publication, dossier, document et image détruits ensuite.

**Contradiction** : l'élève DÉMO voit la publication, mais aucune pièce — `FileNode/get` sur le compte `lms` : « You do not have access to account lo ». La classe DÉMO n'a pas de groupe Stalwart (`adresse_groupe` nul) : le partage du dossier ne l'atteint pas. Limite connue de la démonstration (`demo-poser.ts` : ses publications n'ont pas de pièce), sans rapport avec ce chantier — le chemin de lecture de l'élève est celui de toute pièce. La lecture a été éprouvée par l'auteur : le même composant.

