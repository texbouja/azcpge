# 0.22.9 — Le dépôt de la séance

Sadik, 6 oct. 2026, après l'abandon de 0.22.8 : une autre architecture pour
l'édition des planches.

- **Fichiers** devient un dépôt pur, **commun aux planches d'une même
  séance** (créneau et semaine).
- Un fichier déposé **s'inclut** dans le Texte ou le Markdown, à la place
  voulue, par une instruction. Même seul, un fichier se dépose d'abord,
  puis s'inclut.
- **Texte et Markdown s'excluent** : changer d'onglet, contenu présent,
  avertit que ce contenu sera perdu.
- La portée des liens est **la séance en cours**.

Le cadre plus large — une banque de fichiers Markdown, l'inclusion
sélective de planches — est le chantier 0.30, ouvert à la discussion.

## 1. L'instruction d'inclusion

| écrit | ce qui se compose |
| --- | --- |
| `![[figure.png]]` | l'image, en bloc, à cette place |
| `![[sujet.pdf]]` | toutes les pages du PDF, à la suite |
| `![[sujet.pdf#2]]` | la page 2 seule |
| `![légende](figure.png)` | la syntaxe Markdown standard : le même effet, si `figure.png` est au dépôt |

- La syntaxe `![[ ]]` est celle d'Obsidian ; 0.30 l'étendra
  (`![[Séries entières#Planche 3]]`).
- **Un nom ne se résout que dans le dépôt de la séance.** Une image
  extérieure (`https://…`) ne se charge pas — rien ne sort.
- **Un nom inconnu se voit** : l'aperçu montre `⟦introuvable : nom⟧`, en
  rouge, à sa place.
- Inclusion en **bloc** : une image en milieu de phrase coupe le
  paragraphe.

## 2. Le dépôt

- Une table `colles_depots` : créneau, semaine, nom (unique dans la
  séance), nœud du fichier, type, taille, auteur, date. Les fichiers vivent
  dans le Drive du colleur, `Colles/<classe>/<semaine>/`, comme
  aujourd'hui — la direction les lit déjà.
- Pris : PDF, PNG, JPEG, WebP, GIF ; le quota du socle s'applique (0.10.4).
- **Le nom est celui du fichier**, nettoyé ; un doublon prend un suffixe
  (`figure-2.png`). Pas de renommage : un nom écrit dans une planche ne doit
  pas changer sous elle.
- **Retirer** : possible tant que la colle n'est pas close ; si des
  planches l'incluent, la confirmation dit combien. **Colle close, le dépôt
  est gelé** : les rapports PDF ne doivent pas changer.
- **Partage à l'élève** : quand son énoncé se montre (publication, 0.22.2),
  les fichiers que **sa** planche inclut lui sont partagés en lecture —
  pas les autres du dépôt.

## 3. L'écran de la planche

- Trois onglets : **Texte**, **Markdown** — exclusifs — et **Fichiers**,
  le dépôt (commun : le même pour chaque élève de la colle).
- Passer de Texte à Markdown (ou l'inverse) quand l'onglet quitté a du
  contenu : *« Le contenu de Texte sera perdu. »* Confirmé, il se vide.
- **Markdown (CodeMirror)** : taper `[[` propose les fichiers du dépôt ;
  le choix écrit `![[nom]]`.
- **Texte (TipTap)** : un bouton *Insérer un fichier* (la liste du dépôt)
  pose une **inclusion** à l'endroit du curseur — un bloc qui montre le nom
  et la vignette. **Le bouton seul** (Sadik, 6 oct.) : ni liste à la frappe,
  ni `![[` à taper — le texte riche reste visuel. L'inclusion s'écrit
  `![[nom]]` dans le Markdown que Typst compose.
- L'aperçu montre l'énoncé composé, inclusions comprises.

## 4. Ce qui se compose

Partout où l'énoncé se compose — aperçu et PDF de la planche, énoncé de
l'évaluation, demi-feuilles du groupe, rapport envoyé, impression des
rapports —, le texte se découpe en morceaux : le Markdown par cmarker, les
fichiers par `image()` posé par le socle (une page par page de PDF).
`raw-typst` reste fermé.

Les cartes de rapport à l'écran (élève, direction) montrent le texte ; une
inclusion y paraît comme une pièce à ouvrir.

## 5. Les planches existantes

Migration additive :
- la table `colles_depots` ;
- une planche en mode *Fichier* avec un fichier devient : un dépôt de sa
  séance, et une planche Markdown `![[nom]]` — même énoncé ;
- une planche *Fichier* sans fichier devient une planche Markdown vide.

Les colonnes devenues muettes (`fichier`, `fichier_nom` de la planche ;
`riche`, `markdown` de 0113) se retirent plus tard, dans une migration à
elles, jamais avec une bascule.

## 6. Lots

| lot | |
| --- | --- |
| 1 | migration, table, lecture des inclusions, découpage pour Typst ; tests |
| 2 | API : déposer, lister, retirer ; enregistrer la planche (deux modes) ; composer ; partager |
| 3 | écran : le dépôt, les onglets exclusifs, `[[` dans CodeMirror, l'inclusion dans TipTap |
| 4 | cartes de rapport |
| 5 | recette par *Voir comme* (colleur de démonstration) |

## 7. Suite — les colonnes muettes (7 oct.)

| lot | |
| --- | --- |
| 6 | le code cesse de lire et d'écrire `fichier`, `fichier_nom` (planche) et `riche`, `markdown` (0113) ; bascule |
| 7 | la migration 0115 les retire — après la bascule, jamais avec |
