# Journal — 0.20.8

## 3 nov. 2026

**Chemin écarté — partager la seule tête `professeurs`.** Chaque dossier
intermédiaire porte son propre partage, qui n'hérite pas : la direction ne
verrait toujours que les feuilles. Il faut sa lecture sur chaque dossier du
chemin.

**Question — trois points avant tout code** (plan, § 4) : les noms des
dossiers de professeurs, la porte `entrees/direction`, la racine de *Mes
fichiers*. Posées à Sadik.

**Question — réponses** (Sadik, 3 nov.) : pas d'espaces dans un nom qui
fait une adresse, donc les dossiers de professeurs gardent le leur ; la
porte se tait ; les dossiers partagés restent dans la rubrique *Partagés
avec moi* de la racine.

**Chemin écarté — la lecture des dossiers parents** (plan § 3). Un nœud
sans partage propre hérite de son parent : un document déposé à la main
dans `professeurs/<prof>/Maths` aurait été lu par la direction jusqu'au
recalcul. Le chemin se montre à l'affichage, aucun partage ne change.

**Contradiction — un dossier partagé ne montre que ses enfants directs.**
Lu dans Stalwart v0.16.24 (`crates/common/src/sharing/resources.rs`,
`shared_documents`) : ce qu'on voit d'un compte partagé, ce sont les nœuds
dont le partage nous nomme, et leurs enfants directs — rien au-delà, pour
`FileNode/get` comme pour `FileNode/query`. Le partage de `Colles` à la
direction (0.22.2, lot 7) supposait l'héritage : `Colles/MP1` paraissait,
ses semaines et leurs énoncés non. Sadik, 3 nov. : « beaucoup de dossiers
partagés terminaux restent vides ». Le partage se pose désormais sur chaque
dossier du sous-arbre ; 21 dossiers de semaine rattrapés chez neuf colleurs,
recompté à zéro.

Restent vides, et c'est leur état : deux publications sans pièce (le texte
seul), `Programmes/ECS`, un dossier TIPE où rien n'est déposé, trois
semaines de colle dont le dépôt a été retiré.

**Contradiction — le dossier `Colles` n'est pas la colle.** Sadik, 3 nov. :
les semaines de colle de *Files* restent vides, et beaucoup manquent. Une
planche est un texte en base (`colles_planches`) ; le Drive ne garde que les
pièces qu'un colleur dépose à côté (`colles_depots`, 0.22.9). Relevé :
boujaida_sadik, 95 planches sur 39 séances, aucun dépôt — ses dossiers de
semaine sont ceux d'un dépôt retiré. Le partage à la direction sert ses
rapports de colle, qui lisent ces pièces chez Stalwart avec ses droits.

**Chemin écarté — taire `Colles` dans *Files*, ou retirer son partage.**
L'un cache un partage qui ne sert pas *Files*, l'autre ôte aux rapports de
la direction leurs pièces. Sadik, le même jour : « Je n'arrive plus à cerner
la logique derrière les partages […] Toute la couche est à revoir » — se
conformer à Stalwart et Bulwark, une UX de stockage en ligne, et la lenteur
de la navigation partagée. Aucun correctif de plus avant ce chantier.
