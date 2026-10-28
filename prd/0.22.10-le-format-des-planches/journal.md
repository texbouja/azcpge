# 0.22.10 — Journal

## 28 oct. 2026

**Question — les valeurs du choix.** Lecture de l'agent, à confirmer :
papier A3, A4, A5 ; portrait ou paysage ; 1, 2 ou 4 planches par feuille ;
le défaut reste A4 paysage à deux.

**Chemin écarté — une grille de colonnes à la taille de la feuille.** Ce
que faisait 0.22.4 : une colonne qui déborde casse la grille sur la page
suivante, et la feuille ne se coupe plus proprement. L'imposition compose
chaque planche à la taille de sa case, et laisse déborder sur la case
suivante.

**Contradiction — le compte de recette n'est colleur de rien.** La modale
s'est vue au téléphone sur une colle refaite (`tutoriel-du-temps-captures.ts
planches`) ; la composition, par les tests avec le vrai binaire Typst (A4
portrait par deux, A4 portrait seule, A3 paysage par quatre). Le PDF d'une
vraie colle reste à tirer par un colleur.

**Contradiction — pdf.js absent de l'image depuis le 11 oct.** Le PDF des
planches répondait « Indisponible » (Sadik, 28 oct.) : l'imposition compte
les cases avec pdf.js, que l'image ne portait plus. Sa trace était
attachée à la route d'aperçu, retirée par 7b113d7c (« Typst ne compose
plus l'écran ») ; depuis, tout PDF déposé inclus dans une planche ou un
rapport s'imprimait « illisible », sans erreur. La trace vaut désormais
pour toutes les routes d'API. Les tests ne le voyaient pas : ils lisent
`node_modules`, pas l'image.

**Question — réponse de Sadik (28 oct.).** Les valeurs du choix : non pas
deux listes, mais cinq dispositions en pictogrammes — portrait à une, à
deux l'une sur l'autre, à quatre ; paysage à deux côte à côte, à quatre.
Le papier reste à choisir. Le fichier prend le jour de la colle et son
créneau, au lieu du lundi de la semaine. Le PDF d'une vraie colle, pages
d'un PDF déposé comprises, marche (Sadik).

**Chemin écarté — découper le filigrane par son seul `viewBox`.** Typst
dessine ce qui en sort : le tronc passait sous le feuillage. Le quart
porte un `clipPath` à son cadre. Et `layout` ne mesure rien dans le fond
d'une page : la hauteur se lit dans `page.height`.
