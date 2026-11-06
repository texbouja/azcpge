# 0.32.16 — Le sens d'écriture

Sadik, 6 nov. 2026 : « Les éditeurs ainsi que le rendu HTML du markdown ne
supportent pas l'écriture en RL pour l'arabe. »

Un énoncé, un commentaire de colle, une publication en arabe s'alignaient à
gauche ; la ponctuation partait à l'autre bout de la phrase ; les puces des
listes et la barre des citations restaient du mauvais côté. L'éditeur, lui,
faisait avancer le curseur à rebours.

## La règle

**Chaque bloc prend le sens de sa première lettre.** Un paragraphe arabe se
lit de droite à gauche, un paragraphe français de gauche à droite, dans le
même texte, sans rien régler. Un bloc, c'est un paragraphe, un titre, une
liste, une citation, un tableau, un encadré — et, dans l'éditeur Markdown,
une ligne.

- **Une formule ne décide pas du sens.** « $f$ دالة متصلة على $[a,b]$ » est
  une phrase arabe, même si elle commence par $f$. C'est ce que le réglage
  ordinaire des navigateurs (`dir="auto"`) ne sait pas faire : il juge sur
  le *f*.
- **Une formule et du code gardent leur sens**, de gauche à droite, au milieu
  d'une phrase arabe.
- **Un bloc sans lettre** (une image, une formule seule) garde le sens de ce
  qui l'entoure.
- **Un bloc mêlé** prend le sens de sa première lettre : un paragraphe qui
  commence en arabe et finit en français se lit de droite à gauche.

**Rien ne s'enregistre.** Le sens se calcule à l'affichage ; le contenu
reste ce que l'auteur a écrit (AGENTS.md, *Données et présentation*). Un
texte ancien en arabe s'affiche juste sans être repris.

## Où elle s'applique

| | |
| --- | --- |
| l'éditeur Markdown | ligne par ligne, le curseur et la sélection suivent |
| l'éditeur riche (publications, planches, textes) | bloc par bloc |
| le rendu Markdown (publications, visionneuse, planches, rapports) | bloc par bloc, encadrés compris |
| le texte riche rendu, les messages des fils | bloc par bloc |
| les champs simples : messages, description, observations de colle, résumés, titres | le champ entier, par le navigateur |

**Hors du chantier** : le rédacteur de courrier, qui garde le bouton manuel
de Bulwark — un courrier part chez des lecteurs qui ne recalculent rien, son
sens doit y être écrit.

## État — livré le 6 nov. 2026

Livré tel que prévu (`5f29a49a4`). Vérifié par les tests et par des captures
à la largeur d'un téléphone (éditeurs et rendu, arabe, français et formules
mêlés) ; Sadik l'a vu en ligne sur les rapports de colle de la direction le
6 nov. : « Résultat plus qu'acceptable. »
