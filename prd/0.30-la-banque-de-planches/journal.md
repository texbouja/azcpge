# 0.30 — journal

## 7 oct. 2026

**Question → réponse (Sadik), les points ouverts.** La banque est à chaque
colleur ; la source d'une planche copiée se garde en commentaire
invisible ; corriger, c'est retirer puis redéposer — les planches déjà
incluses gardent leur copie.

**Relevé — le gel, éprouvé sur Stalwart 0.16.24** (dossier jetable, détruit
ensuite, 0 restant). Écrit au nom de `sisadmin@` dans le compte `lms`,
partagé en lecture seule (`mayRead` seul) au compte de recette : celui-ci
lit le dossier et son fichier ; **renommer, supprimer, repartager lui sont
refusés** (« You are not allowed to modify / delete this file node »).
**Mais il peut y ajouter un fichier** : `mayAddChildren: false` n'est pas
tenu. Contourné, pas signalé : ce qu'un colleur ajouterait au dossier de sa
banque n'y entre pas — la plateforme ne lit que ce qu'elle a déposé, dont
le texte se garde en base.

**Chemin écarté — le dossier `Banque/` dans le dossier du colleur.** Le
colleur y a tous les droits (`TOUT`, 0.20) : il pourrait changer un fichier
gelé dans *Files*. Et lui ôter l'écriture sur `Banque/` l'empêcherait d'y
déposer par la plateforme, qui agit en son nom. La banque vit donc à part,
`banques/<colleur>/`, écrite au nom de `sisadmin@`.

**Contradiction — le colleur ne peut citer un blob du compte du centre.**
À la recette, copier une image de la banque au dépôt de la séance
échouait : « You are not an owner of account lo ». Un fichier que le
colleur dépose vient d'un blob de son compte à lui ; celui de la banque a
été envoyé par `sisadmin@` au compte `lms`. L'image se relit au nom du
centre et se renvoie au compte du colleur.

**Chemin écarté — reconnaître une image déjà déposée à son blob.** Chaque
envoi fait un blob neuf, même pour un contenu identique : la même planche
copiée deux fois déposait `cercle.png` puis `cercle-2.png`. Une image de
la banque se reconnaît au dépôt à son nom (ou `cercle-N.png`) et à sa
taille.

## 8 oct. 2026

**Question → réponse (Sadik), le gel revu.** Figer un fichier à son dépôt
s'est révélé contraignant : pas même une coquille ne se corrige. La
banque se dégèle et passe dans les Files du colleur, `Contenu/Banque/`,
modifiable dans l'éditeur — chantier 0.32, qui porte la suite. Le point 2
de l'arbitrage du 6 oct. tient pour la copie : ce qui est copié dans une
planche de colle ne change plus.
