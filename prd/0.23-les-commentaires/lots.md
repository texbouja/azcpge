# 0.23 — Les lots, en détail

Ce document dit, lot par lot, ce qui se pose : fichiers, données, droits,
vérifications. Le plan fait foi ; ceci l'exécute. Il s'appuie sur l'état du
dépôt au 30 sept. 2026 (§ 0), relevé avant d'écrire.

Règles du dépôt rappelées : une migration additive passe avant la bascule,
une destructive seule après ; un commit par étape, en français, avec son bloc
`Chantier / Lot / Reste / Co-Authored-By` ; tout écran vérifié sur téléphone
et poste ; l'écran ne commente pas ; aucun fuseau dans le code.

## 0. L'état du système, relevé

**Ce qui existe et se réutilise tel quel :**

| besoin | ce qui le tient déjà | où |
| --- | --- | --- |
| qui lit une publication | `peutLire(acteur, pub, relations)` — auteur, collègue désigné, espace, activité, classe ; le superStaff par `acteur.tout` | `lib/lms/acces.ts` |
| qui écrit une publication | `peutEcrire` | idem |
| le créateur d'une activité | `cohortes.cree_par` | `db/schema/cohortes.ts` |
| l'acteur du LMS | `acteurDe(request, garde)` | `lib/lms/acces.ts` |
| l'élève et ses absences | écran *Absences*, étendue `soi` (RBAC `eleve/absences/consulter`) | `app/api/sis/absences/route.ts` |
| l'élève, ses notes et ses colles | *Ma fiche* : `suivi.matieres[].devoirs[]`, `suivi.colles[].colles[]` | `components/sis/fiche.tsx`, `lib/sis/suivi.ts` |
| le trimestre d'un jour | `trimestreDuJour(jour, bornes)` | `lib/sis/devoir.ts` |
| le conseil et son gel | `conseils` (`delibere` → `attente_validations` → `clos`), `problemesDeGel` refuse une grille trouée | `lib/sis/conseil-en-base.ts`, `app/api/sis/conseils/[id]/cloture/route.ts` |
| les avis | `expedierCourrier(creds, { destinataire, copiesCachees, sujet, corps })`, au nom de qui agit | `lib/sis/courrier.ts` |
| la trace | `tracer({ sujet, role, genre, objet, objetId, detail })` | `lib/sis/trace.ts` |
| les droits d'écran | `rbac_ecrans (role, ecran, action, acces)`, `exigerEcran` | `lib/sis/garde.ts` |
| les formules | `katex` 0.16 — rendu du courrier (`renderLatex`), feuille et polices servies (`public/katex/fonts`) | `lib/email-math.ts` |
| lire le Markdown | `markdownEnTiptap` — titres, listes, citations, code, tableaux, gras, italique, barré, liens, `$…$`, `$$…$$` ; ce qu'il ne reconnaît pas reste du texte | `lib/sis/tiptap-markdown.ts` (planches, 0.22) |

**Ce qui manque, et que le chantier pose :**

- **aucun rendu Markdown côté navigateur** : la description d'une
  publication s'affiche en texte brut (`whitespace-pre-wrap`), et l'éditeur
  riche lit du JSON, pas du Markdown affiché. Le lecteur se pose sur ce qui
  existe (§ 1.4) ;
- **aucun groupe ni boîte de la scolarité** : les avis de réclamation
  partent en copie cachée aux comptes du staff (statut `administration`),
  relus à chaque envoi ;
- **aucun droit « réclamation »** au RBAC : un écran nouveau (§ 3.2).

**Dev maison, pas de dépendance** (journal, 30 sept.) : les moteurs de
commentaires (Remark42, Isso, Comentario) ne savent ni les droits de nos
objets, ni un fil privé, ni un état ; les services hébergés sortent les
données. Le cœur est à nous ; il réutilise ce qui est ci-dessus.

## Lot 1 — le fil

### 1.1 En base — migration `0082-les-fils.sql` (additive)

```sql
CREATE TABLE fils (
  id text PRIMARY KEY,
  -- L'objet : sa nature et son identifiant, sans clé étrangère (plan § 7).
  nature text NOT NULL CHECK (nature IN ('publication', 'absence', 'note', 'colle')),
  objet_id text NOT NULL,
  forme text NOT NULL CHECK (forme IN ('discussion', 'reclamation')),
  -- Réclamation : l'élève qui la porte ; nul pour une discussion.
  eleve_id text REFERENCES personnes(id),
  etat text CHECK (etat IN ('ouverte', 'close')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  close_le timestamptz,
  close_par text
);
-- Une discussion par objet ; une réclamation ouverte par objet et par élève.
CREATE UNIQUE INDEX fils_discussion ON fils (nature, objet_id) WHERE forme = 'discussion';
CREATE UNIQUE INDEX fils_reclamation_ouverte ON fils (nature, objet_id, eleve_id) WHERE forme = 'reclamation' AND etat = 'ouverte';
CREATE INDEX fils_etat ON fils (forme, etat);

CREATE TABLE fils_messages (
  id text PRIMARY KEY,
  fil_id text NOT NULL REFERENCES fils(id) ON DELETE CASCADE,
  auteur text NOT NULL,          -- l'adresse du centre
  texte text NOT NULL,           -- tel qu'écrit
  ecrit_le timestamptz NOT NULL DEFAULT now(),
  corrige_le timestamptz,
  masque_le timestamptz,
  masque_par text
);
CREATE INDEX fils_messages_fil ON fils_messages (fil_id, ecrit_le);

-- Le dernier avis envoyé, par fil et destinataire : un par heure au plus.
CREATE TABLE fils_avis (
  fil_id text NOT NULL REFERENCES fils(id) ON DELETE CASCADE,
  destinataire text NOT NULL,
  envoye_le timestamptz NOT NULL,
  PRIMARY KEY (fil_id, destinataire)
);
```

Rien n'y est recopié de l'objet : le trimestre, la classe, la matière se
relisent par la nature (§ 3.4).

### 1.2 Le module commun — `lib/fils/`

- `fils-en-base.ts` — `leFil(base, nature, objetId, forme, eleveId?)`,
  `ouvrirLeFil(...)` (idempotent : l'index unique tient la course),
  `lesMessages(base, filId)`, `ecrire(base, filId, auteur, texte)`,
  `corriger(base, messageId, auteur, texte)`, `masquer(base, messageId, par)`,
  `clore(base, filId, par)`.
- `regles.ts` — pur :
  - `lireLeTexte(brut)` : texte non vide, 4 000 caractères au plus, élagué ;
  - `peutCorriger(message, suivants, auteur)` : l'auteur, tant que personne
    n'a écrit après lui ;
  - `messageMontre(message, moderateur)` : un message masqué se lit
    « Message masqué » (texte vidé à la lecture, jamais en base) ;
  - `avisDu(dernier, maintenant)` : un avis par heure et par destinataire.
- **Pas de droit de lecture ici** : chaque module décide qui lit et qui
  écrit selon l'objet (lots 2 à 4). Le module commun ne connaît ni classe ni
  publication.

### 1.3 Les routes — aucune au lot 1

Le fil n'a pas de route à lui : il en aurait une par module, parce que
l'identité se résout différemment au LMS (`acteurDe`) et au SIS
(`exigerEcran`, portée). Les lots 2 à 4 posent les leurs.

### 1.4 L'affichage — `components/fils/`

- `fil.tsx` — la liste des messages (auteur, date à l'heure du centre,
  « modifié », « masqué »), la zone d'écriture, *Envoyer* ; *Corriger* et
  *Masquer* selon les droits rendus par la route. Pas de brouillon
  automatique : un message est un **acte** (il part vers d'autres).
- `texte.tsx` — **le rendu du Markdown et des mathématiques** (§ 1.4.1).

#### 1.4.1 Le rendu

**Aucune dépendance nouvelle.** Le chemin est celui des planches, lu dans
l'autre sens :

1. **Lire** — `markdownEnTiptap(texte)` : le parseur maison, déjà éprouvé
   (`markdown-tiptap.test.ts`), rend un arbre de nœuds ; les formules y sont
   déjà des nœuds (`inlineMath`, `blockMath`, `latex` en attribut).
2. **Afficher** — un parcours de cet arbre en éléments React, pur :
   paragraphes, listes, citations, code, tableaux, gras, italique, barré. Le
   texte passe par React, qui l'échappe : **aucun `innerHTML` sur ce qu'un
   utilisateur a écrit**, donc rien à assainir.
3. **Les mathématiques** — un nœud de formule appelle
   `katex.renderToString(latex, { output: 'html', throwOnError: false,
   strict: 'ignore', displayMode })`, les réglages du courrier. C'est le
   seul HTML injecté, et c'est celui de KaTeX, inerte (ni script ni
   gestionnaire) ; une formule fausse s'affiche en rouge, sans casser le fil.
   Le bloc défile en largeur (`overflow-x: auto`) : sur téléphone, une
   formule longue ne pousse pas la page.
4. **La feuille KaTeX** — `import 'katex/dist/katex.min.css'` dans
   `texte.tsx`, comme l'éditeur du courrier ; les polices sont déjà servies.
   Next la charge avec le composant, pas dans chaque page.

Ce qui se restreint, parce qu'un commentaire n'est pas un document :

- **les titres** se rendent en paragraphe gras — un `#` ne fait pas un titre
  de page sous une publication ;
- **les liens** : `https://` et `mailto:` seulement ; tout autre schéma
  (`javascript:`…) reste du texte ; ils s'ouvrent dans un nouvel onglet,
  `rel="noopener noreferrer"` ;
- **les images** : leur texte, pas l'image (ni image dans ce chantier, plan
  § 4) ;
- **ce que le parseur ne reconnaît pas** reste du texte, tel qu'écrit.

**L'écriture** : une zone de texte simple, où l'on tape le Markdown et les
`$…$` ; *Aperçu* bascule sur le rendu avant *Envoyer*. Pas l'éditeur riche :
sur téléphone, sous une publication, une zone de texte se tape mieux, et la
colonne garde le texte tel qu'écrit.

**Le parseur reste où il est** (`lib/sis/`) : le LMS l'importe déjà pour les
planches ; le déplacer serait un autre lot.

### 1.5 Épreuves

- `lib/__tests__/fils-regles.test.ts` : texte (vide, long), correction
  (avant/après une réponse), masquage à la lecture, cadence des avis.
- `lib/__tests__/fils-texte.test.ts` (rendu serveur du composant) :
  `<script>` et `<img onerror>` restent du texte ; `$\frac{a}{b}$` et
  `$$\int_0^1 f$$` rendent du KaTeX ; une formule fausse ne lève pas ;
  `javascript:` ne devient pas un lien ; `# titre` rend un paragraphe gras.
- Téléphone : une formule en bloc plus large que l'écran défile seule.
- Sur la base réelle, en transaction annulée : ouvrir, écrire, corriger,
  masquer, clore ; l'index refuse une seconde réclamation ouverte.

## Lot 2 — la discussion d'une publication

### 2.1 Les droits — `lib/lms/fil-publication.ts`

- **lire** le fil : `peutLire(acteur, pub, relations)` ;
- **écrire** : lire, **sauf** par `consulter_tout` (spectateurs) et sur une
  archive ; et **par une activité, selon son droit** : `commenter` ou
  `editer` écrit, `lire` lit seulement (0.20.1 ; Sadik, 30 sept.). Lue par
  la classe, un espace ou un droit désigné, elle s'écrit. Migration
  `0083-commenter-par-defaut.sql` : les natures et cohortes officielles
  passent de `lire` à `commenter` ;
- **modérer** (masquer le message d'un autre) : `pub.auteur`, ou le
  créateur (`cohortes.cree_par`) d'une activité **de professeur** visée ; ni l'administration
  ni le superStaff.

### 2.2 La route — `app/api/lms/publications/[id]/fil/route.ts`

- `GET` — les messages (masqués rendus vides), et pour l'acteur :
  `ecrire`, `moderer`, et par message `corriger`.
- `POST { texte }` — écrire ; ouvre le fil au premier message.
- `PATCH { messageId, texte }` — corriger ; `PATCH { messageId, masquer: true }`.
- 404 à qui ne lit pas la publication — comme la publication elle-même.
- Trace : `objet: 'fil'`, `objetId` le fil, `detail` la nature.

### 2.3 L'avis

À l'auteur de la publication, depuis l'adresse de qui écrit, quand ce n'est
pas lui ; un par heure au plus (`fils_avis`). Sujet : « Commentaire —
<titre> » ; corps : le lien de la publication.

### 2.4 L'écran

Sous la publication (`components/lms/lms-publication.tsx`), une zone
*Commentaires* : le nombre en tête, le fil dessous. Rien à plier : on vient
lire.

### 2.5 Épreuves

Droits purs (`fil-publication` : élève lecteur écrit, superStaff lit sans
écrire, archive en lecture, modération au créateur) ; route à 404 pour un
non-lecteur ; écran sur téléphone et poste.

## Lot 3 — la réclamation d'une absence ou d'une note

### 3.1 Le RBAC — migration `0084-les-reclamations.sql` (additive)

```sql
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve',      'reclamations', 'deposer',   'ecriture'),
  ('staff',      'reclamations', 'consulter', 'lecture'),
  ('staff',      'reclamations', 'traiter',   'ecriture'),
  ('superStaff', 'reclamations', 'consulter', 'lecture'),
  ('admin',      'reclamations', 'consulter', 'ecriture'),
  ('admin',      'reclamations', 'traiter',   'ecriture')
ON CONFLICT DO NOTHING;
```

### 3.2 Les droits — `lib/sis/reclamations.ts`

- **Déposer** : l'élève, sur **son** objet — une présence où il est
  `absent`, une note (`notes`) qui est la sienne, une évaluation de colle à
  lui (lot 4) ; et **avant le conseil** (§ 3.4).
- **Lire** : l'élève (les siennes), la scolarité et la direction (toutes).
- **Répondre, clore, masquer** : la scolarité (`traiter`).

### 3.3 Les routes

- `app/api/sis/reclamations/route.ts`
  - `GET` — pour l'élève : les siennes ; pour la scolarité (*À traiter*) :
    ouvertes d'abord, la plus ancienne en tête ; chacune avec son objet
    décrit (nature, élève, classe, matière ou séance, jour, valeur).
  - `POST { nature, objetId, texte }` — l'élève réclame : ouvre le fil, ou
    ajoute au fil ouvert.
- `app/api/sis/reclamations/[id]/route.ts`
  - `GET` — le fil ; `POST { texte }` — un message (élève ou scolarité) ;
  - `PATCH { clore: true }` — la scolarité clôt ; `PATCH { messageId,
    masquer: true }`.

### 3.4 Le conseil

- **Le trimestre d'un objet** se relit par sa nature : une absence par
  `seances.debut`, une note par `periodes.debut_le` de son devoir, une colle
  par la séance de son créneau et de sa semaine.
- **Le délai** : une réclamation s'ouvre tant que le conseil de la classe de
  l'élève pour ce trimestre n'est pas gelé (`etat = 'delibere'`, ou pas de
  conseil encore posé).
- **Le gel refuse** une réclamation ouverte de son trimestre et de ses
  classes : `problemesDeGel` gagne `reclamations: [{ eleve, objet }]`, et la
  route de clôture la rend comme les trous (`conseil_non_gelable`).

### 3.5 Les avis

- à l'ouverture et à chaque message de l'élève : aux comptes du staff
  (`personnes.statut = 'administration'`, en copie cachée), depuis l'adresse
  de l'élève ; un par heure et par fil ;
- à la réponse et à la clôture : à l'élève, depuis l'adresse du membre de la
  scolarité qui répond.

### 3.6 Les écrans

- **Élève** : *Réclamer* sur une note de *Ma fiche* et sur une absence de
  l'écran *Absences* ; un bloc *Réclamations* sur *Ma fiche* (ouvertes et
  closes, leur fil).
- **Scolarité** : un écran *Réclamations* dans *Scolarité* (droit
  `reclamations/consulter`) — la liste, le fil, *Clore* ; un lien vers
  l'objet (le devoir dans *Saisie*, la séance dans *Absences*), où la
  décision se prend.
- Le refus du gel s'affiche dans *Conseils*, avec les trous.

### 3.7 Épreuves

Droits purs (l'élève ne réclame que le sien, et avant le conseil) ; le
trimestre de chaque nature, sur la base réelle en transaction annulée ; le
gel refusé sur une réclamation ouverte ; écrans élève et scolarité,
téléphone et poste.

## Lot 4 — la réclamation d'une colle

- La nature `colle` : l'objet est l'**évaluation** (`colles_evaluations.id`),
  le trimestre celui de sa séance.
- *Réclamer* sur une colle de *Ma fiche* (bloc *Colles*) ; la scolarité la
  reçoit comme les autres (Sadik, 30 sept.). Le colleur n'est pas dans le
  fil.
- Épreuves : dépôt sur sa propre évaluation seulement ; délai du conseil.

## Lot 5 — recette

Comptes jetables par `sisadmin@`, téléphone et poste : l'élève commente une
publication, réclame une note et une absence ; le superStaff lit sans
écrire ; le créateur masque ; la scolarité répond et clôt ; le gel refuse
une réclamation ouverte. Une vraie publication, une vraie note : à
convenir avec Sadik, comme au lot 10 de 0.22.

## Recettes

Comptes jetables par `sisadmin@`, détruits ensuite ; iPhone 13 et poste.

**Lot 4 (1ᵉʳ oct.)** — l'élève réclame sa colle depuis sa fiche ; la
fenêtre nomme la colle ; la scolarité répond, clôt, et le lien mène à
*Colles* ; l'élève voit sa réclamation close, la réponse, le fil fermé, au
téléphone comme au poste (Sadik, 30 sept.).

**Lot 5 (1ᵉʳ oct.)** — chaque rôle, là où les lots 2 à 4 ne l'avaient pas
encore éprouvé : le professeur n'a ni l'écran des réclamations ni leurs
routes (404) ; `sisadmin@` lit *À traiter* et ne réclame rien. Les autres
rôles l'ont été lot par lot : l'élève, le membre d'une activité à
« lire », l'auteur, le superStaff (lot 2) ; l'élève, la scolarité, la
direction (lots 3 et 4).
