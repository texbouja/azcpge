# 0.07.1 — L'habit de l'atelier

Suite directe de 0.07 : l'atelier fonctionne, mais il parle encore le vert et
le rouge d'Overleaf, et sa page de connexion ne dit pas à qui il appartient.

## 1. Ce que la configuration permet, et ce qu'elle ne permet pas

Overleaf se règle par variables pour le logo de l'en-tête, le titre, les
pieds de page et une phrase sous le formulaire de connexion. **Ni couleur, ni
mise en page** : les couleurs sont compilées dans la feuille de style de
l'image, la page de connexion est un gabarit de l'image.

Reconstruire l'image pour si peu serait disproportionné. La voie retenue
**reste de la configuration au sens large** : des fichiers posés à côté de
l'atelier et montés dans le conteneur, sans toucher à l'image. Les retirer
rend l'atelier d'origine.

## 2. Les couleurs

Le fichier de la marque (`marque/couleurs.json`) donne deux accents, et leur
rôle :

| Overleaf | devient | pourquoi |
| --- | --- | --- |
| **vert** — boutons, liens d'action, « Recompiler » | **bordeaux** `#86171c` | la couleur du centre |
| **rouge** — erreurs, suppression, alertes | **teal** `#0a6d6b` | « le signal » : ce que le bordeaux ne peut pas porter, puisqu'il dit le centre |

Toutes les nuances suivent (fonds pâles, survols, bordures), à la même
clarté que celles d'Overleaf. Le bleu des liens ordinaires ne bouge pas.

La feuille de remplacement **se déduit de celle de l'image**, elle ne s'écrit
pas à la main : chaque règle qui porte un vert ou un rouge est reprise, la
couleur changée. Une montée de version d'Overleaf se suit donc en rejouant
l'outil, sans rien relire.

## 3. La page de connexion

La même carte que celle du socle : le monogramme du centre, **Atelier
LaTeX**, et dessous **Overleaf · mpstar.ma**. Puis l'adresse, le mot de
passe, un bouton pleine largeur **Se connecter**, et en pied le nom du centre
qui mène à `mpstar.ma`. Pas de barre de navigation, pas de lien « mot de
passe oublié » — l'atelier n'envoie pas de courrier (0.07 § 3).

## 4. Un seul geste

`node scripts/atelier-habillage.mjs --appliquer` : déduit les couleurs, pose
les fichiers dans `/opt/atelier/habillage/`, redémarre l'atelier (une
trentaine de secondes). Les sources vivent dans le dépôt (`atelier/`).

## 5. Les lots

| Lot | ce qui se montre |
| --- | --- |
| **1 — les couleurs** | projets, éditeur, boutons et erreurs en bordeaux et teal |
| **2 — la connexion** | la carte du socle, sur ordinateur et sur téléphone |

## 6. Ce qu'il faut savoir

Les deux gabarits remplacés (`user/login.pug`, et l'inclusion d'analyse
d'audience qui porte désormais la feuille du centre) le sont **en entier** :
une nouvelle version d'Overleaf qui les modifierait ne serait pas suivie
d'elle-même. À relire à chaque reconstruction de l'image.

## 7. État — 24 sept. 2026

**Son nom, pour ceux qui s'en servent : Forge LaTeX** — la forge des
documents pédagogiques de la plateforme. À l'intérieur du projet, il reste
« l'atelier » : « la forge », dans les fondations, désigne déjà le dépôt
`texbouja/azcpge`.

**Ses polices** sont celles du socle : Fira Sans pour l'interface, Fira Code
pour l'éditeur (sauf pour qui choisit OpenDyslexic dans ses réglages).

**Livré.** La connexion est la carte du socle — monogramme, *Forge LaTeX*,
*Overleaf · mpstar.ma*, bouton bordeaux —, vérifiée sur ordinateur et sur
téléphone. Dans l'atelier, les actions sont bordeaux, les erreurs teal.

**Ce qui reste vert** : le petit logo Overleaf de l'éditeur et l'illustration
de la page d'accueil. Ce sont des images, pas des couleurs ; les remplacer
serait un autre geste.

**Le bandeau bleu** en haut de chaque page (« Bienvenu dans le serveur
Overleaf de la plateforme mpstra.ma ») est un message d'administration posé
dans l'atelier, pas l'habit : il porte deux coquilles (*Bienvenu*,
*mpstra*). Il se corrige ou se retire depuis *Admin › Messages système*.
