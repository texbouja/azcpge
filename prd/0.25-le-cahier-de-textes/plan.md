# 0.25 — Le cahier de textes

## 1. Le besoin

Sadik, 1ᵉʳ oct. : « le cahier de texte des profs. Réside dans lms. Rédigé
par les profs, contrôlable en lecture seule par superStaff. Possibilités
d'édition calquée sur celle des profs. Rendu HTML sous forme d'un
timeline. »

Ce que le cahier de textes **est** : la trace, séance après séance, de ce
qui a été fait en classe et de ce qui est donné à faire. Il appartient au
professeur qui tient la séance ; la direction le contrôle.

*(0.24 était déjà pris — l'heure du centre — et un numéro ne se
redistribue pas : le chantier prend 0.25, dans la dizaine du LMS.)*

## 2. Ce qui existe déjà

| besoin | ce qui le tient | où |
| --- | --- | --- |
| les séances de l'année | `seances` : 3 129 cours, 318 TP, 318 préparations, 3 615 colles ; classe, matière, heure murale, remplaçant | `db/schema/temps.ts` |
| qui tient une séance | son affectation, ou son remplaçant (`remplacant_id`) — la lecture de *Ma semaine* | `app/api/sis/ma-semaine` |
| l'édition d'un professeur | la planche : Markdown (CodeMirror) ou texte riche (Tiptap), formules, aller-retour sans perte ; brouillon enregistré seul | `components/lms/lms-planche.tsx`, `lib/sis/tiptap-markdown.ts` |
| les pièces jointes | celles des publications, dans les fichiers Stalwart du compte `lms` | `lib/lms/publications.ts` |
| le rendu Markdown et formules | celui des commentaires (0.23), sans `innerHTML` sur ce que l'auteur écrit | `components/fils/texte.tsx` |
| la lecture seule du superStaff | `consulter_tout` du LMS : il lit tout, n'écrit rien | `lib/lms/acces.ts` |

## 3. La proposition

### 3.1 Une entrée par séance

**Une séance tenue a une entrée** : ce qui a été fait (*contenu*) et ce qui
est donné (*travail*), pour une échéance — par défaut la prochaine séance
de la même classe et de la même matière. Rien n'est recopié de la séance :
la classe, la matière, le jour se lisent par elle (AGENTS.md, « Données et
présentation »).

Séances concernées : `cours`, `tp`, `preparation`. Les colles ont leur
planche (0.22) et n'entrent pas au cahier.

### 3.2 Qui écrit, qui lit

| | écrit | lit |
| --- | --- | --- |
| le professeur qui tient la séance (ou la remplace) | oui | ses classes |
| le superStaff | non | tout — c'est le contrôle |
| l'élève | non | **à trancher** (§ 6) |
| la scolarité (staff) | — | non : elle n'a pas de LMS (0.23) |

### 3.3 L'édition

Celle de la planche : Markdown ou texte riche, formules, bascule sans perte,
**brouillon enregistré seul** (1,5 s, et à la fermeture) ; plus les pièces
jointes des publications. Un brouillon n'est lu que de son auteur ; le
rendre visible est un geste (*Publier*), comme une publication.

### 3.4 Le rendu : une frise

Par cours (classe × matière), les séances en frise verticale, datées, la
plus récente en tête ; chaque entrée montre son contenu et son travail, et
le travail porte son échéance. Les séances passées sans entrée paraissent
comme telles — un trou dans la frise est ce que le contrôle cherche.

- **Le professeur** : un onglet *Cahier* dans son cours ; il écrit depuis la
  frise, sur la séance.
- **Le superStaff** : un écran *Cahiers* du LMS, classe par classe, en
  lecture seule ; le compte des séances sans entrée par cours, en donnée.

## 4. En base

- `cahier_entrees` — `seance_id` (unique), `contenu`, `travail` (tels
  qu'écrits, Markdown), `travail_pour` (une séance, ou une date), `auteur`,
  `publiee_le`, `cree_le`, `modifiee_le`.
- `cahier_pieces` — comme les pièces des publications : un nœud de fichier
  Stalwart par pièce.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — l'entrée | les tables ; qui écrit une séance ; écrire, publier ; ses épreuves |
| 2 — l'édition | l'éditeur de la planche sur une séance, les pièces jointes |
| 3 — la frise du professeur | l'onglet *Cahier* du cours |
| 4 — le contrôle | l'écran *Cahiers* du superStaff, lecture seule, les trous comptés |
| 5 — la lecture des élèves | si elle est retenue (§ 6) |
| 6 — recette | chaque rôle, téléphone et poste |

## 6. À trancher

1. **Les élèves lisent-ils le cahier de leur classe ?** C'est l'usage (le
   travail à faire y est donné) ; sans eux, le cahier est un registre de
   contrôle seulement.
2. **« Édition calquée sur celle des profs »** : l'éditeur de la planche
   (Markdown / riche, formules, pièces jointes) — est-ce bien ce qu'il faut
   entendre ?
3. **Le brouillon** : l'entrée est-elle visible dès qu'elle est écrite, ou
   seulement publiée ?
4. **Les séances concernées** : cours, TP, préparations — et les colles hors
   du cahier ?
5. **Une séance sans entrée** : la frise la montre vide ; faut-il en plus
   un rappel au professeur (comme le rappel d'appel) ?
