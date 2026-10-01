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

Séances concernées : **`cours` et `tp`, rien d'autre** (Sadik, 1ᵉʳ oct.).

### 3.2 Qui écrit, qui lit

| | écrit | lit |
| --- | --- | --- |
| le professeur du cours — un remplacement n'y change rien | oui | ses cours |
| le superStaff | non | tout — c'est le contrôle |
| l'élève | non | **non** (Sadik, 1ᵉʳ oct.) |
| la scolarité (staff) | — | non : elle n'a pas de LMS (0.23) |

### 3.3 L'édition

Celle de la planche : **Tiptap ou CodeMirror dans la même interface**,
formules, bascule sans perte (Sadik, 1ᵉʳ oct.), enregistrée au fil de la
saisie (1,5 s, et à la fermeture) ; plus les pièces jointes des
publications. **Visible dès qu'elle est écrite, et toujours modifiable** :
ni brouillon ni geste de publication.

### 3.5 Le rappel

**Le professeur reçoit un rappel** (Sadik, 1ᵉʳ oct.) : un courrier par jour,
le soir, qui nomme les séances du jour restées sans entrée — une fois par
séance, jamais deux. Il part de l'identité de service, comme le rappel
d'appel (0.04.2), par un script en `cron` dont la pose attend l'accord de
Sadik.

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
  qu'écrits, Markdown), `travail_pour` (la séance de l'échéance), `auteur`,
  `cree_le`, `modifiee_le`.
- `cahier_rappels` — la séance, et quand son rappel est parti.
- `cahier_pieces` — comme les pièces des publications : un nœud de fichier
  Stalwart par pièce.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — l'entrée | les tables ; qui écrit une séance ; écrire ; ses épreuves |
| 2 — l'édition | l'éditeur de la planche sur une séance, les pièces jointes |
| 3 — la frise du professeur | l'onglet *Cahier* du cours |
| 4 — le contrôle | l'écran *Cahiers* du superStaff, lecture seule, les trous comptés |
| 5 — le rappel | la règle, le script, la ligne de `cron` prête |
| 6 — recette | chaque rôle, téléphone et poste |

## 6. Tranché (Sadik, 1ᵉʳ oct.)

1. **Les élèves ne lisent pas** le cahier.
2. **L'édition** : Tiptap ou CodeMirror, dans la même interface.
3. **La visibilité** : immédiate ; l'entrée reste modifiable.
4. **Les séances** : cours et TP, rien d'autre.
5. **Le rappel** : oui, le professeur en reçoit un.

## 7. Recette (1ᵉʳ oct.)

Une classe de recette, son professeur, une élève et un superStaff jetables,
détruits ensuite ; iPhone 13 et poste.

| | téléphone | poste |
| --- | --- | --- |
| le professeur : la frise compte (3 séances faites, 3 sans entrée) | ✓ | — |
| il écrit le TP en Markdown, formule comprise ; l'échéance proposée est la séance suivante ; enregistré seul | ✓ | — |
| l'entrée se lit dans la frise, formule rendue, échéance dite ; rien ne déborde | ✓ | ✓ |
| la direction : la carte de la classe compte (3 faites, 2 sans entrée) et ouvre la frise, sans rien à écrire ; écrire lui est refusé | ✓ | ✓ |
| l'élève : ni onglet, ni cahier (404) | ✓ | ✓ |

**Les pièces (1ᵉʳ oct.)** — le professeur, au téléphone, joint la photo de
son manuscrit depuis la fenêtre de l'entrée ; elle se range dans son
dossier du Drive du centre et paraît en vignette dans la frise ; la
direction, au poste, la lit à son nom et l'ouvre en grand. Une séance qui
n'a qu'une photo n'est plus « sans entrée ».
